
import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env';
import healthRouter from './routes/health.routes';
import patientRouter from './routes/patient.routes';
import procedureRouter from './routes/procedure.routes';
import reminderRouter from './routes/reminder.routes';
import unresponsiveRouter from './routes/unresponsive.routes';
import dashboardRouter from './routes/dashboard.routes';
import bookingRouter from './routes/booking.routes';
import analyticsRouter from './routes/analytics.routes';
import appointmentRouter from './routes/appointment.routes';
import { notFoundHandler, errorHandler } from './middlewares/error.middleware';

const app: Application = express();

// Global Security & Utility Middlewares
app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_URL,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition'],
    credentials: true,
  })
);

// Prevent sensitive booking tokens from appearing in request logs.
app.use(
  morgan('dev', {
    skip: req =>
      req.path.startsWith('/api/bookings/') ||
      req.path.startsWith('/api/public/schedule/'),
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Base Routes
app.use('/api/health', healthRouter);
app.use('/api/patients', patientRouter);
app.use('/api/procedures', procedureRouter);
app.use('/api/reminders', reminderRouter);
app.use('/api/unresponsive', unresponsiveRouter);
app.use('/api/dashboard', dashboardRouter);

// Patient Self-Service Booking Routes
app.use('/api/bookings', bookingRouter);
app.use('/api/public/schedule', bookingRouter);

// Analytics Routes
app.use('/api/analytics', analyticsRouter);
app.use('/api/bookings', bookingRouter);
app.use('/api/analytics', analyticsRouter);
app.use('/api/appointments', appointmentRouter);

// Error Handling Middlewares
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
