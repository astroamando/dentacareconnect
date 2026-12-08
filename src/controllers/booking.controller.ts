import { Request, Response, NextFunction } from 'express';
import { SelfServiceBookingService } from '../services/self-service-booking.service';
import { ApiError } from '../utils/ApiError';

/**
 * GET /api/public/schedule/:bookingToken & GET /api/bookings/:bookingToken
 * Validates bookingToken and returns patient + procedure context.
 */
export const getSelfServiceBookingDetails = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const bookingToken = req.params.bookingToken || req.params.token;
    const context = await SelfServiceBookingService.getBookingContextByToken(bookingToken);

    res.status(200).json({
      success: true,
      message: 'Scheduling details retrieved successfully.',
      // Top-level fields expected by frontend/src/app/book/[token]/page.tsx
      procedureName: context.treatment.procedureName,
      patientName: `${context.patient.firstName} ${context.patient.lastName}`,
      alreadyBooked: context.alreadyBooked,
      data: context,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/bookings/:token/slots?date=YYYY-MM-DD
 * Returns available 30-minute time slots for the selected date.
 */
export const getAvailableSlotsByDate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const bookingToken = req.params.token || req.params.bookingToken;
    const date = req.query.date as string;

    if (!date) {
      throw new ApiError(400, 'Query parameter "date" (YYYY-MM-DD) is required.');
    }

    const slots = await SelfServiceBookingService.getAvailableSlotsForDate(bookingToken, date);

    res.status(200).json({
      success: true,
      date,
      slots,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/public/schedule/:bookingToken & POST /api/bookings/:token/confirm
 * Confirms or reschedules an appointment via self-service bookingToken.
 */
export const submitSelfServiceBooking = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const bookingToken = req.params.bookingToken || req.params.token;
    const { scheduledAt, notes } = req.body;

    const bookingResult = await SelfServiceBookingService.confirmSelfServiceBooking({
      bookingToken,
      scheduledAt,
      notes,
    });

    res.status(bookingResult.action === 'BOOKED' ? 201 : 200).json({
      success: true,
      message:
        bookingResult.action === 'BOOKED'
          ? 'Appointment confirmed successfully!'
          : 'Appointment rescheduled successfully!',
      // Top-level fields expected by frontend/src/app/book/[token]/page.tsx
      appointmentId: bookingResult.appointment.id,
      scheduledAt: bookingResult.appointment.scheduledAt,
      emailStatus: 'SENT',
      emailProvider: process.env.RESEND_API_KEY ? 'resend' : 'mock',
      data: bookingResult,
    });
  } catch (error) {
    next(error);
  }
};