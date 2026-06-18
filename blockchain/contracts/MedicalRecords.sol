// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract MedicalRecords {

    // ==================== CẤU TRÚC DỮ LIỆU ====================

    // Một hồ sơ bệnh án (giữ nguyên tương thích ngược)
    struct Record {
        uint256 id;
        string ipfsCID;
        string recordType;
        string description;
        uint256 timestamp;
        address uploadedBy;
        bool exists;
    }

    // Consent với scope + expiry
    struct Consent {
        uint8 scope;        // 0=full, 1=prescriptions, 2=lab_results, 3=visits
        uint256 expiresAt;  // 0 = không giới hạn
        bool isActive;
    }

    // ==================== LƯU TRỮ ====================

    // patientAddress => danh sách ID hồ sơ
    mapping(address => uint256[]) private patientRecordIds;

    // recordId => Record
    mapping(uint256 => Record) private records;

    // patientAddress => doctorAddress => Consent (nâng cấp từ bool)
    mapping(address => mapping(address => Consent)) private accessPermissions;

    // recordId => hash (integrity proof)
    mapping(uint256 => bytes32) public recordHashes;

    // prescriptionId => hash
    mapping(uint256 => bytes32) public prescriptionHashes;

    // prescriptionId => đã phát thuốc chưa
    mapping(uint256 => bool) private prescriptionDispensed;

    uint256 private recordCounter = 0;

    address public admin;

    // ==================== EIP-712 META-TRANSACTIONS ====================
    mapping(address => uint256) public nonces;

    bytes32 public DOMAIN_SEPARATOR;
    bytes32 public constant ACCESS_TYPEHASH = keccak256("AccessConsent(address patient,address doctor,uint8 scope,uint256 expiresAt,uint256 nonce)");
    bytes32 public constant REVOKE_TYPEHASH = keccak256("RevokeConsent(address patient,address doctor,uint256 nonce)");

    // ==================== SỰ KIỆN ====================

    event RecordAdded(uint256 indexed recordId, address indexed patient, address indexed doctor);
    event AccessGranted(address indexed patient, address indexed doctor, uint8 scope, uint256 expiresAt);
    event AccessRevoked(address indexed patient, address indexed doctor);
    event RecordHashStored(uint256 indexed recordId, bytes32 dataHash, address indexed storedBy);
    event PrescriptionHashStored(uint256 indexed prescriptionId, bytes32 dataHash);
    event PrescriptionDispensed(uint256 indexed prescriptionId, address indexed dispensedBy);
    event AuditEvent(address indexed actor, string action, bytes32 dataHash, uint256 timestamp);

    // ==================== CONSTRUCTOR ====================

    constructor() {
        admin = msg.sender;
        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes("MedicalRecords")),
                keccak256(bytes("1")),
                block.chainid,
                address(this)
            )
        );
    }

    // ==================== MODIFIER ====================

    modifier onlyAuthorized(address patient) {
        require(
            msg.sender == patient || 
            (accessPermissions[patient][msg.sender].isActive && 
             (accessPermissions[patient][msg.sender].expiresAt == 0 || 
              accessPermissions[patient][msg.sender].expiresAt > block.timestamp)),
            "Khong co quyen truy cap"
        );
        _;
    }

    modifier onlyAdmin() {
        require(msg.sender == admin, "Chi admin duoc thuc hien");
        _;
    }

    // ==================== HÀM GỐC (tương thích ngược) ====================

    function addRecord(
        address patient,
        string memory ipfsCID,
        string memory recordType,
        string memory description
    ) public {
        require(
            accessPermissions[patient][msg.sender].isActive || msg.sender == patient,
            "Bac si chua duoc cap quyen"
        );

        recordCounter++;
        records[recordCounter] = Record({
            id: recordCounter,
            ipfsCID: ipfsCID,
            recordType: recordType,
            description: description,
            timestamp: block.timestamp,
            uploadedBy: msg.sender,
            exists: true
        });

        patientRecordIds[patient].push(recordCounter);
        emit RecordAdded(recordCounter, patient, msg.sender);
    }

    // ==================== QUẢN LÝ QUYỀN TRUY CẬP (nâng cấp) ====================

    /**
     * Cấp quyền truy cập với scope và thời hạn
     * scope: 0=full, 1=prescriptions, 2=lab_results, 3=visits
     * expiresAt: Unix timestamp, 0 = không giới hạn
     */
    function grantAccessWithScope(address doctor, uint8 scope, uint256 expiresAt) public {
        accessPermissions[msg.sender][doctor] = Consent({
            scope: scope,
            expiresAt: expiresAt,
            isActive: true
        });
        emit AccessGranted(msg.sender, doctor, scope, expiresAt);
    }

    /**
     * Cấp quyền truy cập bằng chữ ký EIP-712 của Bệnh nhân thông qua Relayer (Admin)
     */
    function grantAccessForWithSig(
        address patient,
        address doctor,
        uint8 scope,
        uint256 expiresAt,
        uint256 nonce,
        bytes memory signature
    ) public onlyAdmin {
        require(nonces[patient] == nonce, "Invalid nonce");
        nonces[patient]++;

        bytes32 structHash = keccak256(
            abi.encode(
                ACCESS_TYPEHASH,
                patient,
                doctor,
                scope,
                expiresAt,
                nonce
            )
        );

        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                DOMAIN_SEPARATOR,
                structHash
            )
        );

        address signer = recoverSigner(digest, signature);
        require(signer == patient, "Invalid signature");

        accessPermissions[patient][doctor] = Consent({
            scope: scope,
            expiresAt: expiresAt,
            isActive: true
        });
        emit AccessGranted(patient, doctor, scope, expiresAt);
    }

    /**
     * Cấp quyền truy cập đơn giản (full, không giới hạn) - tương thích ngược
     */
    function grantAccess(address doctor) public {
        accessPermissions[msg.sender][doctor] = Consent({
            scope: 0,
            expiresAt: 0,
            isActive: true
        });
        emit AccessGranted(msg.sender, doctor, 0, 0);
    }

    function revokeAccess(address doctor) public {
        accessPermissions[msg.sender][doctor].isActive = false;
        emit AccessRevoked(msg.sender, doctor);
    }

    /**
     * Thu hồi quyền truy cập bằng chữ ký EIP-712 của Bệnh nhân thông qua Relayer (Admin)
     */
    function revokeAccessForWithSig(
        address patient,
        address doctor,
        uint256 nonce,
        bytes memory signature
    ) public onlyAdmin {
        require(nonces[patient] == nonce, "Invalid nonce");
        nonces[patient]++;

        bytes32 structHash = keccak256(
            abi.encode(
                REVOKE_TYPEHASH,
                patient,
                doctor,
                nonce
            )
        );

        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                DOMAIN_SEPARATOR,
                structHash
            )
        );

        address signer = recoverSigner(digest, signature);
        require(signer == patient, "Invalid signature");

        accessPermissions[patient][doctor].isActive = false;
        emit AccessRevoked(patient, doctor);
    }

    function hasAccess(address patient, address doctor) public view returns (bool) {
        Consent memory c = accessPermissions[patient][doctor];
        if (!c.isActive) return false;
        if (c.expiresAt != 0 && c.expiresAt <= block.timestamp) return false;
        return true;
    }

    function getAccessScope(address patient, address doctor) public view returns (uint8, uint256, bool) {
        Consent memory c = accessPermissions[patient][doctor];
        return (c.scope, c.expiresAt, c.isActive);
    }

    /**
     * Giải mã người ký từ digest và signature (v, r, s)
     */
    function recoverSigner(bytes32 digest, bytes memory signature) public pure returns (address) {
        if (signature.length != 65) {
            return address(0);
        }
        bytes32 r;
        bytes32 s;
        uint8 v;
        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }
        return ecrecover(digest, v, r, s);
    }

    // ==================== INTEGRITY PROOF (hash lên chain) ====================

    /**
     * Lưu hash dữ liệu hồ sơ lên blockchain để xác minh tính toàn vẹn
     */
    function storeRecordHash(uint256 recordId, bytes32 dataHash) public onlyAdmin {
        recordHashes[recordId] = dataHash;
        emit RecordHashStored(recordId, dataHash, msg.sender);
    }

    /**
     * Xác minh hash: so sánh hash cung cấp với hash đã lưu
     */
    function verifyRecordHash(uint256 recordId, bytes32 dataHash) public view returns (bool) {
        return recordHashes[recordId] == dataHash;
    }

    // ==================== ĐƠN THUỐC ====================

    /**
     * Lưu hash đơn thuốc lên blockchain
     */
    function storePrescriptionHash(uint256 prescriptionId, bytes32 dataHash) public onlyAdmin {
        prescriptionHashes[prescriptionId] = dataHash;
        emit PrescriptionHashStored(prescriptionId, dataHash);
    }

    /**
     * Đánh dấu đơn thuốc đã phát (tránh dùng lại)
     */
    function markPrescriptionDispensed(uint256 prescriptionId) public onlyAdmin {
        require(!prescriptionDispensed[prescriptionId], "Don thuoc da duoc phat");
        prescriptionDispensed[prescriptionId] = true;
        emit PrescriptionDispensed(prescriptionId, msg.sender);
    }

    /**
     * Kiểm tra đơn thuốc đã phát chưa
     */
    function isPrescriptionDispensed(uint256 prescriptionId) public view returns (bool) {
        return prescriptionDispensed[prescriptionId];
    }

    // ==================== AUDIT TRAIL ====================

    /**
     * Ghi sự kiện audit lên blockchain (cho các hành động nhạy cảm)
     */
    function emitAuditEvent(string memory action, bytes32 dataHash) public onlyAdmin {
        emit AuditEvent(msg.sender, action, dataHash, block.timestamp);
    }

    // ==================== TRUY VẤN ====================

    function getRecords(address patient)
        public
        view
        onlyAuthorized(patient)
        returns (Record[] memory)
    {
        uint256[] memory ids = patientRecordIds[patient];
        Record[] memory result = new Record[](ids.length);

        for (uint256 i = 0; i < ids.length; i++) {
            result[i] = records[ids[i]];
        }

        return result;
    }

    function getRecordCount(address patient) public view returns (uint256) {
        return patientRecordIds[patient].length;
    }
}
