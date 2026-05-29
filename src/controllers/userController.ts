import { Request, Response } from 'express';
import { sendSuccess, asyncHandler } from '../middleware/errorHandler';
import userService from '../services/userService';

export class UserController {
  async createUser(req: Request, res: Response): Promise<void> {
    const { email } = req.body;
    const user = await userService.createUser(email);
    sendSuccess(res, user, 201);
  }

  async getUser(req: Request, res: Response): Promise<void> {
    const { userId } = req.params;
    const user = await userService.getUserById(userId);
    sendSuccess(res, user);
  }

  async getAllUsers(req: Request, res: Response): Promise<void> {
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = parseInt(req.query.offset as string) || 0;

    const users = await userService.getAllUsers(limit, offset);
    sendSuccess(res, users);
  }

  async deleteUser(req: Request, res: Response): Promise<void> {
    const { userId } = req.params;
    await userService.deleteUser(userId);
    sendSuccess(res, { message: 'User deleted successfully' });
  }
}

export default new UserController();
