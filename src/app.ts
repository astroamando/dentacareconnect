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
<<<<<<< HEAD
import dashboardRouter from './routes/dashboard.routes';
import bookingRouter from './routes/booking.routes';
=======
import analyticsRouter from './routes/analytics.routes';
>>>>>>> 778ce6f42ad8f3133b246e60b66f7ddc295b8c8e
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
app.use(morgan('dev', { skip: req => req.path.startsWith('/api/bookings/') }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// API Base Routes
app.use('/api/health', healthRouter);
app.use('/api/patients', patientRouter);
app.use('/api/procedures', procedureRouter);
app.use('/api/reminders', reminderRouter);
app.use('/api/unresponsive', unresponsiveRouter);
<<<<<<< HEAD
app.use('/api/dashboard', dashboardRouter);
app.use('/api/public/schedule', bookingRouter);
=======
app.use('/api/analytics', analyticsRouter);
>>>>>>> 778ce6f42ad8f3133b246e60b66f7ddc295b8c8e

// Error Handling Middlewares (Must be registered after all routes)
app.use(notFoundHandler);
app.use(errorHandler);

export default app;

