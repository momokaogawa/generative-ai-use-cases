import { Router } from 'express';
import { handler as webSearchHandler } from '../../webSearch';
import { wrapHandler } from './helpers';

export const router = Router();

router.get('/', wrapHandler(webSearchHandler));
