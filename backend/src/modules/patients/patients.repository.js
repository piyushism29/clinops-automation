import { prisma } from '../../shared/db/prisma.js';
import { formatDateOnly, parseDateOnly } from '../../shared/utils/errors.js';

function serializePatient(patient) {
  if (!patient) return null;
  return {
    ...patient,
    dateOfBirth: formatDateOnly(patient.dateOfBirth),
    retentionUntil: formatDateOnly(patient.retentionUntil),
  };
}

export async function generatePatientCode(tx) {
  const year = new Date().getUTCFullYear();
  const rows = await tx.$queryRaw`SELECT nextval('patient_code_seq')::text AS seq`;
  const seq = String(rows[0].seq).padStart(5, '0');
  return `CLN-${year}-${seq}`;
}

export async function findPatients({ where, skip, take }) {
  const [rows, total] = await Promise.all([
    prisma.patient.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
    prisma.patient.count({ where }),
  ]);
  return { items: rows.map(serializePatient), total };
}

export async function findPatientById(id) {
  const patient = await prisma.patient.findUnique({
    where: { id },
    include: {
      _count: {
        select: { appointments: true, medicalRecords: true },
      },
    },
  });
  return serializePatient(patient);
}

export async function isDoctorAssignedToPatient(doctorId, patientId) {
  if (!doctorId) return false;
  const [appt, record] = await Promise.all([
    prisma.appointment.findFirst({ where: { doctorId, patientId }, select: { id: true } }),
    prisma.medicalRecord.findFirst({ where: { doctorId, patientId }, select: { id: true } }),
  ]);
  return Boolean(appt || record);
}

export async function createPatientRecord(data, createdById) {
  return prisma.$transaction(async (tx) => {
    const patientCode = await generatePatientCode(tx);
    const created = await tx.patient.create({
      data: {
        patientCode,
        name: data.name,
        dateOfBirth: parseDateOnly(data.dateOfBirth),
        gender: data.gender,
        phone: data.phone,
        email: data.email || null,
        address: data.address,
        bloodGroup: data.bloodGroup || null,
        emergencyContact: data.emergencyContact || null,
        createdById,
      },
    });
    return serializePatient(created);
  });
}

export async function updatePatientRecord(id, data) {
  const updateData = {};
  if (data.name !== undefined) updateData.name = data.name;
  if (data.dateOfBirth !== undefined) updateData.dateOfBirth = parseDateOnly(data.dateOfBirth);
  if (data.gender !== undefined) updateData.gender = data.gender;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email || null;
  if (data.address !== undefined) updateData.address = data.address;
  if (data.bloodGroup !== undefined) updateData.bloodGroup = data.bloodGroup || null;
  if (data.emergencyContact !== undefined) updateData.emergencyContact = data.emergencyContact || null;

  const updated = await prisma.patient.update({ where: { id }, data: updateData });
  return serializePatient(updated);
}

export async function archivePatientRecord(id, { reason, retentionUntil }) {
  const updated = await prisma.patient.update({
    where: { id },
    data: {
      isArchived: true,
      archivedAt: new Date(),
      archiveReason: reason,
      retentionUntil,
    },
  });
  return serializePatient(updated);
}

export async function restorePatientRecord(id) {
  const updated = await prisma.patient.update({
    where: { id },
    data: {
      isArchived: false,
      archivedAt: null,
      archiveReason: null,
      retentionUntil: null,
    },
  });
  return serializePatient(updated);
}
