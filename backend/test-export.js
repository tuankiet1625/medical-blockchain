const axios = require('axios');
const jwt = require('jsonwebtoken');
require('dotenv').config();

async function test() {
  try {
    // 1. Get an existing record ID from DB
    const { PrismaClient } = require('@prisma/client');
    const prisma = new PrismaClient();
    const record = await prisma.medicalRecord.findFirst({
      where: { blockchainHash: { not: null } }
    });
    if (!record) {
      console.log('No anchored record found');
      return;
    }
    const doctor = await prisma.doctor.findFirst({
      where: { id: record.createdByDoctorId }
    });
    if (!doctor) {
        console.log('No doctor found');
        return;
    }
    
    // 2. Generate a token
    const token = jwt.sign(
      { sub: doctor.userId, role: 'DOCTOR', doctor: { id: doctor.id } },
      process.env.JWT_SECRET || 'your_super_secret_key_change_in_production',
      { expiresIn: '1h' }
    );
    console.log('Using Record ID:', record.id);
    
    // 3. Call the API
    const response = await axios.post(
      `http://localhost:3000/api/medical-records/${record.id}/export-ipfs`,
      {},
      { headers: { Authorization: `Bearer ${token}` } }
    );
    console.log('Success:', response.data);
  } catch (err) {
    console.error('Catch Error:', err.response ? err.response.data : err);
  }
}
test();

