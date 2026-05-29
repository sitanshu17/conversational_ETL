import { Request, Response } from 'express';
import { sendSuccess } from '../middleware/errorHandler';
import datasetService from '../services/datasetService';
import { AppError, ErrorCodes } from '../utils/errors';

export class DatasetController {
  async uploadDataset(req: Request, res: Response): Promise<void> {
    // Handle file upload (new method)
    if (req.file) {
      const { userId } = req.body;

      if (!userId) {
        throw new AppError('userId is required', ErrorCodes.INVALID_INPUT);
      }

      const datasetName = req.body.name || req.file.originalname.split('.')[0];

      const dataset = await datasetService.uploadDatasetFile({
        userId,
        file: {
          originalName: req.file.originalname,
          mimeType: req.file.mimetype,
          filePath: req.file.path, // Path to file on disk (from multer diskStorage)
        },
        datasetName,
      });

      sendSuccess(res, dataset, 201); // 8709831807
      return;
    }

    // Handle metadata upload (existing method)
    const { userId, name, columns } = req.body;

    const dataset = await datasetService.createDataset({
      userId,
      name,
      columns,
    });

    sendSuccess(res, dataset, 201);
  }

  async getDatasets(req: Request, res: Response): Promise<void> {
    const { userId } = req.query;
    const limit = parseInt(req.query.limit as string) || 10;
    const offset = parseInt(req.query.offset as string) || 0;

    let datasets;
    if (userId) {
      datasets = await datasetService.getDatasetsByUser(userId as string, limit, offset);
    } else {
      datasets = await datasetService.getAllDatasets(limit, offset);
    }

    sendSuccess(res, datasets);
  }

  async getDataset(req: Request, res: Response): Promise<void> {
    const { datasetId } = req.params;
    const dataset = await datasetService.getDatasetById(datasetId);
    sendSuccess(res, dataset);
  }

  async getDatasetColumns(req: Request, res: Response): Promise<void> {
    const { datasetId } = req.params;
    const columns = await datasetService.getDatasetColumns(datasetId);
    sendSuccess(res, columns);
  }

  async deleteDataset(req: Request, res: Response): Promise<void> {
    const { datasetId } = req.params;
    await datasetService.deleteDataset(datasetId);
    sendSuccess(res, { message: 'Dataset deleted successfully' });
  }
}

export default new DatasetController();
