import { Router } from 'express';
import multer, { StorageEngine } from 'multer';
import path from 'path';
import { asyncHandler } from '../middleware/errorHandler';
import userController from '../controllers/userController';
import datasetController from '../controllers/datasetController';
import queryController from '../controllers/queryController';

const router = Router();

// Multer configuration for disk storage
const storage: StorageEngine = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), 'uploads');
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Save with timestamp to avoid name conflicts: sales_data_1676234567890.csv
    const timestamp = Date.now();
    const originalName = path.parse(file.originalname);
    const filename = `${originalName.name}_${timestamp}${originalName.ext}`;
    cb(null, filename);
  },
});

// Multer configuration for file uploads
const upload = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    const allowedExtensions = ['.csv', '.xlsx', '.xls'];

    const isMimeAllowed = allowedMimes.includes(file.mimetype);
    const isExtensionAllowed = allowedExtensions.some((ext) =>
      file.originalname.toLowerCase().endsWith(ext),
    );

    if (isMimeAllowed || isExtensionAllowed) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Only CSV and Excel files are allowed.'));
    }
  },
});

// User routes
router.post('/users', asyncHandler((req, res) => userController.createUser(req, res)));
router.get('/users', asyncHandler((req, res) => userController.getAllUsers(req, res)));
router.get('/users/:userId', asyncHandler((req, res) => userController.getUser(req, res)));
router.delete('/users/:userId', asyncHandler((req, res) => userController.deleteUser(req, res)));

// Dataset routes
router.post(
  '/upload-dataset',
  upload.single('file'),
  asyncHandler((req, res) => datasetController.uploadDataset(req, res)),
);
router.get('/datasets', asyncHandler((req, res) => datasetController.getDatasets(req, res)));
router.get('/datasets/:datasetId', asyncHandler((req, res) => datasetController.getDataset(req, res)));
router.get('/datasets/:datasetId/columns', asyncHandler((req, res) => datasetController.getDatasetColumns(req, res)));
router.delete('/datasets/:datasetId', asyncHandler((req, res) => datasetController.deleteDataset(req, res)));

// Query routes
router.post('/ask-question', asyncHandler((req, res) => queryController.askQuestion(req, res)));
router.get('/query-history', asyncHandler((req, res) => queryController.getQueryHistory(req, res)));
router.get('/query-history/:queryId', asyncHandler((req, res) => queryController.getQuery(req, res)));
router.delete('/query-history/:queryId', asyncHandler((req, res) => queryController.deleteQuery(req, res)));

export default router;
