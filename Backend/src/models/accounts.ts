import mongoose, { Schema, Document } from 'mongoose';

export interface IAccount extends Document {
  email: string;
  refreshToken: string;
  name?: string;
  googleId?: string;
  createdAt: Date;
  updatedAt: Date;
}

const AccountSchema: Schema = new Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true, 
      lowercase: true,
      trim: true,
    },
    refreshToken: {
      type: String,
      required: true,
    },
    name: {
      type: String,
      trim: true,
    },
    googleId: {
      type: String,
      index: true, 
    },
  },
  {
    timestamps: true, 
  }
);

export const Account = mongoose.model<IAccount>('Account', AccountSchema);
