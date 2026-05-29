import userRepository from '../repositories/userRepository';
import { User } from '../utils/types';
import { AppError, ErrorMessages, ErrorCodes } from '../utils/errors';

export class UserService {
  async createUser(email: string): Promise<User> {
    // Check if user already exists
    const existingUser = await userRepository.findByEmail(email);
    if (existingUser) {
      throw new AppError(
        `User with email ${email} already exists`,
        ErrorCodes.CONFLICT,
      );
    }

    return userRepository.create(email);
  }

  async getUserById(userId: string): Promise<User> {
    const user = await userRepository.findById(userId);
    if (!user) {
      throw new AppError(ErrorMessages.NOT_FOUND, ErrorCodes.NOT_FOUND);
    }
    return user;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return userRepository.findByEmail(email);
  }

  async getAllUsers(limit: number = 10, offset: number = 0): Promise<User[]> {
    return userRepository.findAll(limit, offset);
  }

  async deleteUser(userId: string): Promise<void> {
    const user = await this.getUserById(userId);
    const deleted = await userRepository.delete(userId);
    if (!deleted) {
      throw new AppError('Failed to delete user', ErrorCodes.INTERNAL_ERROR);
    }
  }
}

export default new UserService();
