import bcrypt from 'bcryptjs';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { AccountStatus, type RoleName } from '@prisma/client';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/appError.js';
import type { LoginInput, RegisterInput } from './auth.validator.js';

const SALT_ROUNDS = 10;

export interface SafeUserDto {
  userId: number;
  fullName: string;
  email: string;
  phone: string | null;
  role: RoleName;
  accountStatus: AccountStatus;
  createdAt: Date;
}

export interface AuthResult {
  token: string;
  user: SafeUserDto;
}

function signAccessToken(user: SafeUserDto): string {
  const options: SignOptions = {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
  };

  return jwt.sign(
    {
      userId: user.userId,
      email: user.email,
      role: user.role,
    },
    env.jwtSecret,
    options
  );
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const existingUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { userId: true },
  });

  if (existingUser) {
    throw new AppError('An account with this email address already exists', 409);
  }

  const roleRecord = await prisma.role.upsert({
    where: { roleName: input.role },
    update: {},
    create: { roleName: input.role },
  });

  const passwordHash = await bcrypt.hash(input.password, SALT_ROUNDS);

  const createdUser = await prisma.user.create({
    data: {
      fullName: input.fullName.trim(),
      email: normalizedEmail,
      phone: input.phone?.trim() || null,
      passwordHash,
      roleId: roleRecord.roleId,
      accountStatus: AccountStatus.ACTIVE,
    },
    include: {
      role: true,
    },
  });

  const safeUser: SafeUserDto = {
    userId: createdUser.userId,
    fullName: createdUser.fullName,
    email: createdUser.email,
    phone: createdUser.phone,
    role: createdUser.role.roleName,
    accountStatus: createdUser.accountStatus,
    createdAt: createdUser.createdAt,
  };

  const token = signAccessToken(safeUser);
  return { token, user: safeUser };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const foundUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    include: { role: true },
  });

  if (!foundUser) {
    throw new AppError('Invalid email address or password', 401);
  }

  const isPasswordValid = await bcrypt.compare(input.password, foundUser.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email address or password', 401);
  }

  if (foundUser.accountStatus !== AccountStatus.ACTIVE) {
    throw new AppError(
      'Your account is currently not active. Please contact platform support.',
      403
    );
  }

  const safeUser: SafeUserDto = {
    userId: foundUser.userId,
    fullName: foundUser.fullName,
    email: foundUser.email,
    phone: foundUser.phone,
    role: foundUser.role.roleName,
    accountStatus: foundUser.accountStatus,
    createdAt: foundUser.createdAt,
  };

  const token = signAccessToken(safeUser);
  return { token, user: safeUser };
}

export async function getUserProfile(userId: number): Promise<SafeUserDto> {
  const foundUser = await prisma.user.findUnique({
    where: { userId },
    include: { role: true },
  });

  if (!foundUser) {
    throw new AppError('User account not found', 404);
  }

  return {
    userId: foundUser.userId,
    fullName: foundUser.fullName,
    email: foundUser.email,
    phone: foundUser.phone,
    role: foundUser.role.roleName,
    accountStatus: foundUser.accountStatus,
    createdAt: foundUser.createdAt,
  };
}
