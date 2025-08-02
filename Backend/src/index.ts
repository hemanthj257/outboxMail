// src/index.ts
import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';
import logger from 'morgan';
import session from 'express-session';
import passport from './config/google_strategy';
import authRoutes from './routes/authRoutes';
import mailRoutes from './routes/mailRoutes';
import './sockets/server'; 
import {connectMongo} from './models/mongoClient'

connectMongo();

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;

// CORS
app.use(cors({
  origin: process.env.FRONTEND_URL,
  credentials: true,
}));

// Logging & Parsers
app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session
app.use(session({
  secret: process.env.SESSION_SECRET!,
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false, // set to true in prod with HTTPS
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000,
  }
}));

// Passport
app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use('/auth', authRoutes);
app.use('/api', mailRoutes);

app.get('/', (req, res) => res.send("Backend running"));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
function connectToMongo() {
  throw new Error('Function not implemented.');
}

