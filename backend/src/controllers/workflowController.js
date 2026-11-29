const graphParser = require('../compiler/graphParser');
const mongoose = require('mongoose');
const Workflow = require('../models/Workflow');
const streamCompiler = require('../compiler/streamCompiler');
const notificationService = require('../services/notificationService');

/**
 * Create a new visual workflow and compile its pipeline
 */
const createWorkflow = async (req, res) => {
  try {
    const { name, description, nodes, edges, isActive = true } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Workflow name is required' });
    }

    if (isActive && nodes?.length) {
      try { graphParser.parse({ nodes, edges }); }
      catch (error) { return res.status(400).json({error:error.message}); }
    }
    const workflow = await Workflow.create({
      factoryId:req.factoryId,
      name,
      description,
      nodes: nodes || [],
      edges: edges || [],
      isActive,
    });

    if (workflow.isActive && workflow.nodes.length > 0) {
      streamCompiler.compileWorkflow(workflow);
    }

    return res.status(201).json({
      success: true,
      message: 'Workflow created and compiled successfully',
      data: workflow,
    });
  } catch (error) {
    console.error('[WorkflowController] Create Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Get all workflows
 */
const getAllWorkflows = async (req, res) => {
  try {
    const workflows = await Workflow.find({factoryId:req.factoryId}).sort({ updatedAt: -1 });
    return res.status(200).json({
      success: true,
      count: workflows.length,
      data: workflows,
    });
  } catch (error) {
    console.error('[WorkflowController] Get All Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Get single workflow by ID
 */
const getWorkflowById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const workflow = await Workflow.findOne({_id:req.params.id,factoryId:req.factoryId});
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }
    return res.status(200).json({
      success: true,
      data: workflow,
    });
  } catch (error) {
    console.error('[WorkflowController] Get By ID Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Update an existing workflow and recompile
 */
const updateWorkflow = async (req, res) => {
  try {
    const { name, description, nodes, edges, isActive } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const workflow = await Workflow.findOne({_id:req.params.id, factoryId:req.factoryId});
    if (!workflow) return res.status(404).json({error:'Workflow not found'});
    for (const [key,value] of Object.entries({ name, description, nodes, edges, isActive })) {
      if (value !== undefined) workflow.set(key,value);
    }
    if (workflow.isActive && workflow.nodes.length) {
      try { graphParser.parse(workflow); }
      catch (error) { return res.status(400).json({error:error.message}); }
    }
    await workflow.save();
    if (workflow.isActive && workflow.nodes.length) {
      streamCompiler.compileWorkflow(workflow);
    } else {
      streamCompiler.stopWorkflow(workflow._id.toString());
    }

    return res.status(200).json({
      success: true,
      message: 'Workflow updated and recompiled',
      data: workflow,
    });
  } catch (error) {
    console.error('[WorkflowController] Update Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

/**
 * Delete a workflow
 */
const deleteWorkflow = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    const workflow = await Workflow.findOneAndDelete({_id:req.params.id,factoryId:req.factoryId});
    if (!workflow) {
      return res.status(404).json({ error: 'Workflow not found' });
    }

    streamCompiler.stopWorkflow(workflow._id.toString());

    return res.status(200).json({
      success: true,
      message: 'Workflow deleted successfully',
    });
  } catch (error) {
    console.error('[WorkflowController] Delete Error:', error);
    return res.status(500).json({ error: error.message });
  }
};

const testWorkflowNode = async (req, res) => {
  if (!req.factoryId || !mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(404).json({ error: 'Workflow not found' });
  }
  try {
    const workflow = await Workflow.findOne({ _id: req.params.id, factoryId: req.factoryId });
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    const node = workflow.nodes.find(candidate => candidate.id === req.params.nodeId);
    if (node?.type !== 'notification-dispatcher') {
      return res.status(404).json({ error: 'Notification node not found' });
    }

    const result = await notificationService.dispatch(node.data || {}, {
      deviceId: 'test-device', metric: 'temperature', value: 85, ts: Date.now(),
    }, {
      factoryId: req.factoryId, workflowId: String(workflow._id), nodeId: node.id, test: true,
    });
    switch (result.status) {
      case 'sent': return res.json({ success: true });
      case 'rate-limited': return res.status(429).json({ error: 'Wait for the notification cooldown before testing again.' });
      case 'invalid-provider': return res.status(400).json({ error: 'Select a supported notification provider.' });
      case 'unavailable': return res.status(503).json({ error: 'This notification provider is unavailable for your factory.' });
      default: return res.status(502).json({ error: 'The notification provider could not deliver the message.' });
    }
  } catch {
    return res.status(500).json({ error: 'The test notification could not be recorded.' });
  }
};

module.exports = {
  createWorkflow,
  getAllWorkflows,
  getWorkflowById,
  updateWorkflow,
  deleteWorkflow,
  testWorkflowNode,
};
