import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import routes from './routes.js';

const app = express();
app.use(cors(), express.json());
app.use('/api', routes);
// one place for all errors
app.use((err, req, res, next) => {
  const message = err.code === 11000 ? 'This record already exists' : err.message;
  res.status(err.status || (err.code === 11000 || ['ValidationError', 'CastError'].includes(err.name) ? 400 : 500)).json({ message });
});
await mongoose.connect(process.env.MONGO_URI);
app.listen(process.env.PORT || 5000, () => console.log('API running'));
