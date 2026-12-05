import { Request, Response, NextFunction } from 'express';
import { SelfServiceBookingService } from '../services/self-service-booking.service';

/**
 * GET /api/public/schedule/:bookingToken
 * Public endpoint opened when the patient taps their WhatsApp/SMS link.
 * Returns patient context, treatment info, and available 30-min clinic slots.
 */
export const getSelfServiceBookingDetails = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { bookingToken } = req.params;

    const context = await SelfServiceBookingService.getBookingContextByToken(bookingToken);

    res.status(200).json({
      success: true,
      message: 'Scheduling details retrieved successfully.',
      data: context,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/public/schedule/:bookingToken
 * Public endpoint to confirm or reschedule an appointment without requiring login.
 */
export const submitSelfServiceBooking = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { bookingToken } = req.params;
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
      data: bookingResult,
    });
  } catch (error) {
    next(error);
  }
};
