import { Request, Response } from 'express';
import { sendSuccess } from '../middleware/errorHandler';
import queryService from '../services/queryService';

export class QueryController {
  async askQuestion(req: Request, res: Response): Promise<void> {
    const { datasetId, question } = req.body;

    // Generate SQL from question using AI
    const query = await queryService.generateSQLFromQuestion(datasetId, question);

    sendSuccess(res, query, 201);
  }

  async getQueryHistory(req: Request, res: Response): Promise<void> {
    const { datasetId } = req.query;
    const limit = parseInt(req.query.limit as string) || 20;
    const offset = parseInt(req.query.offset as string) || 0;

    let history;
    if (datasetId) {
      history = await queryService.getDatasetQueryHistory(datasetId as string, limit, offset);
    } else {
      history = await queryService.getAllQueries(limit, offset);
    }

    sendSuccess(res, history);
  }

  async getQuery(req: Request, res: Response): Promise<void> {
    const { queryId } = req.params;
    const query = await queryService.getQueryById(queryId);
    sendSuccess(res, query);
  }

  async deleteQuery(req: Request, res: Response): Promise<void> {
    const { queryId } = req.params;
    await queryService.deleteQuery(queryId);
    sendSuccess(res, { message: 'Query deleted successfully' });
  }
}

export default new QueryController();
