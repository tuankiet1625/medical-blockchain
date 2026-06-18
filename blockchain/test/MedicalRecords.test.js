const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("MedicalRecords", function () {
  let contract, patient, doctor, stranger;

  beforeEach(async () => {
    [patient, doctor, stranger] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("MedicalRecords");
    contract = await Factory.deploy();
  });

  it("Bệnh nhân cấp quyền cho bác sĩ", async () => {
    await contract.connect(patient).grantAccess(doctor.address);
    expect(await contract.hasAccess(patient.address, doctor.address)).to.equal(
      true,
    );
  });

  it("Bác sĩ upload hồ sơ sau khi được cấp quyền", async () => {
    await contract.connect(patient).grantAccess(doctor.address);
    await contract
      .connect(doctor)
      .addRecord(
        patient.address,
        "QmFakeIPFSHash123",
        "Blood Test",
        "Xet nghiem mau dinh ky",
      );
    const records = await contract.connect(doctor).getRecords(patient.address);
    expect(records.length).to.equal(1);
    expect(records[0].ipfsCID).to.equal("QmFakeIPFSHash123");
  });

  it("Người lạ KHÔNG được xem hồ sơ", async () => {
    await expect(
      contract.connect(stranger).getRecords(patient.address),
    ).to.be.revertedWith("Khong co quyen truy cap");
  });

  it("Thu hồi quyền bác sĩ", async () => {
    await contract.connect(patient).grantAccess(doctor.address);
    await contract.connect(patient).revokeAccess(doctor.address);
    expect(await contract.hasAccess(patient.address, doctor.address)).to.equal(
      false,
    );
  });
});
