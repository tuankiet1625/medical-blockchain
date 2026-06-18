# Medical Blockchain System

Hệ thống quản lý hồ sơ y tế dựa trên công nghệ Blockchain, đảm bảo tính toàn vẹn và minh bạch của dữ liệu sức khỏe.

## Kiến trúc dự án

Dự án bao gồm 3 phần chính:
1.  **Blockchain**: Smart Contracts (Solidity) và môi trường phát triển Hardhat.
2.  **Backend**: API service xây dựng bằng NestJS, kết hợp với Prisma ORM và PostgreSQL.
3.  **Frontend**: Giao diện người dùng xây dựng bằng React (Vite), TypeScript và Tailwind CSS.

---

## Hướng dẫn cài đặt và chạy dự án

### 1. Yêu cầu hệ thống
*   Node.js (v18 trở lên)
*   npm hoặc yarn
*   PostgreSQL database
*   Tài khoản Pinata (để lưu trữ tệp lên IPFS - tùy chọn)

### 2. Cài đặt chi tiết

#### Bước 1: Khởi chạy Blockchain (Hardhat)
```bash
cd blockchain
npm install
npx hardhat node
```
*Giữ terminal này chạy để duy trì node blockchain địa phương.*

#### Bước 2: Deploy Smart Contract
Mở một terminal mới:
```bash
cd blockchain
npx hardhat run scripts/deploy.js --network localhost
```
*Sau khi chạy, copy địa chỉ hợp đồng (Contract Address) để cấu hình cho Backend và Frontend.*

#### Bước 3: Cấu hình và chạy Backend
```bash
cd backend
npm install

# Tạo file .env từ mẫu và cấu hình:
# DATABASE_URL, JWT_SECRET, BLOCKCHAIN_RPC_URL, CONTRACT_ADDRESS, v.v.
cp .env.example .env 

# Khởi tạo database
npx prisma generate
npx prisma db push

# Chạy server ở chế độ phát triển
npm run start:dev
```

#### Bước 4: Cấu hình và chạy Frontend
```bash
cd frontend
npm install

# Tạo file .env và cấu hình VITE_API_URL, VITE_CONTRACT_ADDRESS
cp .env.example .env

# Chạy frontend
npm run dev
```

---

## Các tính năng chính
*   **Quản lý Bệnh án**: Tạo và truy xuất hồ sơ y tế với mã băm được lưu trên Blockchain.
*   **Lịch sử thăm khám**: Ghi lại chi tiết các lần khám bệnh và đối soát tính toàn vẹn.
*   **Đơn thuốc điện tử**: Kê đơn và xác thực đơn thuốc trên chuỗi khối.
*   **Quản lý quyền truy cập**: Bệnh nhân có thể cấp quyền xem hồ sơ cho Bác sĩ.
*   **Lưu trữ IPFS**: Tài liệu đính kèm được lưu trữ phi tập trung qua IPFS (Pinata).
*   **Audit Logs**: Nhật ký hoạt động chi tiết để truy vết mọi thay đổi.

---

## Công nghệ sử dụng
*   **Smart Contract**: Solidity, Hardhat, Ethers.js v6.
*   **Backend**: NestJS, TypeScript, Prisma, PostgreSQL, Passport JWT.
*   **Frontend**: React 19, Vite, TanStack Query, Tailwind CSS, Lucide React.
*   **Storage**: IPFS (Pinata).
