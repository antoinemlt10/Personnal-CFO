import { Router } from 'express';
import summaryRoutes from './summaryRoutes';
import budgetRoutes from './budgetRoutes';
import forecastRoutes from './forecastRoutes';
import transactionRoutes from './transactionRoutes';
import agentRoutes from './agentRoutes';
import userRoutes from './userRoutes';
import analyticsRoutes from './analyticsRoutes';
import conversationRoutes from './conversationRoutes';
import suggestionsRoutes from './suggestionsRoutes';
import categoryRoutes from './categoryRoutes';
import goalRoutes from './goalRoutes';
import notificationRoutes from './notificationRoutes';
import plaidRoutes from './plaidRoutes';
import savingsRoutes from './savingsRoutes';
import simulatorRoutes from './simulatorRoutes';
import simulationRoutes from './simulationRoutes';

const router = Router();

// Monte les différentes routes
router.use('/summary', summaryRoutes);
router.use('/budget', budgetRoutes);
router.use('/forecast', forecastRoutes);
router.use('/transactions', transactionRoutes);
router.use('/agent', agentRoutes);
router.use('/user', userRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/conversations', conversationRoutes);
router.use('/suggestions', suggestionsRoutes);
router.use('/categories', categoryRoutes);
router.use('/goals', goalRoutes);
router.use('/notifications', notificationRoutes);
router.use('/plaid', plaidRoutes);
router.use('/savings', savingsRoutes);
router.use('/simulator', simulatorRoutes);
router.use('/simulations', simulationRoutes);

// Route de santé
router.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'budget-agent-backend',
  });
});

export default router;
