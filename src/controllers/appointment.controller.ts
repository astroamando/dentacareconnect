import { Request, Response, NextFunction } from 'express';
import { AppointmentStatus } from '@prisma/client';
import { AppointmentService } from '../services/appointment.service';

export const getAppointments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { date, status, patientId } = req.query;
    const appointments = await AppointmentService.listAppointments({
      date: typeof date === 'string' ? date : undefined,
      status:
        typeof status === 'string' && status in AppointmentStatus
          ? (status as AppointmentStatus)
          : undefined,
      patientId: typeof patientId === 'string' ? patientId : undefined,
    });

    res.status(200).json({
      success: true,
      count: appointments.length,
      data: appointments,
    });
  } catch (error) {
    next(error);
  }
};

export const createAppointment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const appointment = await AppointmentService.createAppointment(req.body);
    res.status(201).json({
      success: true,
      message: 'Appointment scheduled successfully.',
      data: appointment,
    });
  } catch (error) {
    next(error);
  }
};

export const updateAppointment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const appointment = await AppointmentService.updateAppointment(
      req.params.id,
      req.body
    );
    res.status(200).json({
      success: true,
      message: 'Appointment updated successfully.',
      data: appointment,
    });
  } catch (error) {
    next(error);
  }
};