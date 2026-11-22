/**
 * Visual Workflow CRUD & Compilation Routes
 * Base path: /api/workflows
 */
const express = require('express');
const router = express.Router();
const {
  createWorkflow,
  getAllWorkflows,
  getWorkflowById,
  updateWorkflow,
  deleteWorkflow,
} = require('../controllers/workflowController');

// List all workflows for the active factory
router.get('/', getAllWorkflows);

// Create and compile a new visual workflow DAG
router.post('/', createWorkflow);

// Fetch, update/recompile, or delete a single workflow by ID
router.get('/:id', getWorkflowById);
router.put('/:id', updateWorkflow);
router.delete('/:id', deleteWorkflow);

module.exports = router;
