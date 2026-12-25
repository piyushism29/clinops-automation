import { Router } from 'express';
import { prisma } from '../../shared/db/prisma.js';
import { asyncHandler, formatDateOnly } from '../../shared/utils/errors.js';
import { authenticate } from '../../shared/middleware/auth.js';

const router = Router();

function todayUtcRange() {
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return start;
}

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const today = todayUtcRange();
    const { role, doctorId } = req.user;

    if (role === 'ADMIN') {
      const [
        totalUsers,
        activeDoctors,
        activePatients,
        archivedPatients,
        todayAppointments,
        totalAppointments,
        recentAuditLogs,
        appointmentsByStatus,
      ] = await Promise.all([
        prisma.user.count(),
        prisma.doctor.count({ where: { isAvailable: true, user: { status: 'ACTIVE' } } }),
        prisma.patient.count({ where: { isArchived: false } }),
        prisma.patient.count({ where: { isArchived: true } }),
        prisma.appointment.count({ where: { appointmentDate: today } }),
        prisma.appointment.count(),
        prisma.auditLog.findMany({
          take: 8,
          orderBy: { createdAt: 'desc' },
          include: { user: { select: { name: true, role: true } } },
        }),
        prisma.appointment.groupBy({ by: ['status'], _count: { status: true } }),
      ]);

      return res.status(200).json({
        role,
        summary: {
          totalUsers,
          activeDoctors,
          activePatients,
          archivedPatients,
          todayAppointments,
          totalAppointments,
        },
        appointmentsByStatus: appointmentsByStatus.map((g) => ({
          status: g.status,
          count: g._count.status,
        })),
        recentAuditLogs,
      });
    }

    if (role === 'DOCTOR') {
      if (!doctorId) {
        return res.status(200).json({
          role,
          summary: { todayAppointments: 0, upcomingAppointments: 0, myPatients: 0, myRecords: 0 },
          todaySchedule: [],
        });
      }

      const [todayAppointments, upcomingAppointments, myRecords, assignedPatients, todaySchedule] =
        await Promise.all([
          prisma.appointment.count({ where: { doctorId, appointmentDate: today } }),
          prisma.appointment.count({
            where: { doctorId, appointmentDate: { gte: today }, status: { in: ['SCHEDULED', 'CONFIRMED'] } },
          }),
          prisma.medicalRecord.count({ where: { doctorId } }),
          prisma.patient.count({
            where: {
              OR: [
                { appointments: { some: { doctorId } } },
                { medicalRecords: { some: { doctorId } } },
              ],
            },
          }),
          prisma.appointment.findMany({
            where: { doctorId, appointmentDate: today },
            include: {
              patient: { select: { id: true, patientCode: true, name: true, gender: true } },
              medicalRecord: { select: { id: true } },
            },
            orderBy: { appointmentTime: 'asc' },
          }),
        ]);

      return res.status(200).json({
        role,
        summary: {
          todayAppointments,
          upcomingAppointments,
          myPatients: assignedPatients,
          myRecords,
        },
        todaySchedule: todaySchedule.map((a) => ({
          ...a,
          appointmentDate: formatDateOnly(a.appointmentDate),
          hasMedicalRecord: Boolean(a.medicalRecord),
          medicalRecord: undefined,
        })),
      });
    }

    // RECEPTIONIST
    const [activePatients, todayAppointments, scheduledCount, cancelledCount, availableDoctors, todaySchedule] =
      await Promise.all([
        prisma.patient.count({ where: { isArchived: false } }),
        prisma.appointment.count({ where: { appointmentDate: today } }),
        prisma.appointment.count({
          where: { status: { in: ['SCHEDULED', 'CONFIRMED'] }, appointmentDate: { gte: today } },
        }),
        prisma.appointment.count({ where: { status: 'CANCELLED', appointmentDate: today } }),
        prisma.doctor.count({ where: { isAvailable: true, user: { status: 'ACTIVE' } } }),
        prisma.appointment.findMany({
          where: { appointmentDate: today },
          include: {
            patient: { select: { id: true, patientCode: true, name: true, phone: true } },
            doctor: {
              select: {
                id: true,
                specialization: true,
                user: { select: { name: true } },
              },
            },
          },
          orderBy: { appointmentTime: 'asc' },
          take: 15,
        }),
      ]);

    return res.status(200).json({
      role,
      summary: {
        activePatients,
        todayAppointments,
        upcomingScheduled: scheduledCount,
        cancelledToday: cancelledCount,
        availableDoctors,
      },
      todaySchedule: todaySchedule.map((a) => ({
        ...a,
        appointmentDate: formatDateOnly(a.appointmentDate),
      })),
    });
  }),
);

export default router;
