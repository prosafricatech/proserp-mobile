// Project Management strings for the WBS tab: timeline activities, tasks and their views (read as
// dictionary.projectManagement.wbs). Keep keys aligned with src/i18n/sw/projectManagement/wbs.ts.
// The form strings every Project Management form shares (name, code, position, weights, dates)
// live in dictionary.projectManagement.core.shared; the field hints in dictionary.tooltips.
const wbs = {
  // ---- Copied from web dictionary.projectManagement.wbs
  // (src/dictionaries/en/projectManagement/wbsBudgetsClaims.json). The clone, gantt and treeView
  // blocks are not ported (see WbsList.tsx). ----
  common: {
    noDatesSet: 'No start/end dates set — execution progress only.',
    onTrack: 'Execution is on track with time elapsed.',
    lagging: 'Execution is lagging behind time elapsed. Monitor closely.',
    behindSchedule: 'Execution is significantly behind schedule.',
    progressStatus: 'Progress status.',
    execution: 'Execution',
    timeElapsed: 'Time Elapsed',
    timeNotSet: 'Time: Not Set',
    notSet: 'Not Set',
    duration: 'Duration',
    remaining: 'Remaining',
    days: 'days',
    weight: 'Weight',
    progress: 'Progress',
    quantity: 'Quantity',
    executed: 'Executed',
    close: 'Close',
    edit: 'Edit',
    delete: 'Delete',
    view: 'View',
    confirmDelete: 'Confirm Delete',
    tasks: 'Tasks',
  },
  activity: {
    confirmDeleteText: 'Are you sure you want to delete this Timeline Activity?',
    notFound: 'No Timeline Activity Found',
    loadMore: 'Load more activities',
  },
  task: {
    confirmDeleteText: 'Are you sure you want to delete this Task?',
    addTaskFor: 'Add {name} Task',
  },
  taskView: {
    taskTitle: '{name} Task',
    taskDetails: 'Task details',
    detailsAndUsage: 'Task details and resource usage',
    percentOf: '% of ',
    deliverables: 'Deliverables',
    materialUsed: 'Material Used',
    deliverablesTable: 'Deliverables Table',
    code: 'Code',
    description: 'Description',
    contributionPercentage: 'Contribution Percentage',
    noDeliverables: 'No task deliverables for this task',
    date: 'Date',
    productName: 'Product Name',
    quantity: 'Quantity',
    budgetedQuantity: 'Budgeted Quantity',
    budgetBalance: 'Budget Balance',
    // Web dictionary.projectManagement.materialIssued.aggregated (the MaterialIssuedSelector
    // switch TaskView borrows from the subcontracts tab).
    aggregated: 'Aggregated',
  },

  // ---- Copied from web dictionary.forms.projects (src/dictionaries/en/forms/projectsAndMisc.json). ----
  forms: {
    // forms.projects.wbs: the timeline activity form.
    wbs: {
      errors: {
        nameRequired: 'Activity name is required',
        weightRequired: 'Weighted percentage is required',
      },
      titles: {
        edit: 'Edit: {name}',
        newSub: 'New {name} Activity',
        new: 'New Timeline Activity',
      },
    },
    // forms.projects.tasks: the task form.
    tasks: {
      errors: {
        nameRequired: 'Task name is required',
        nameMax: 'Task name must not exceed 191 characters',
        weightRequired: 'Weight Percentage is required',
        weightMin: 'Weight Percentage must be greater than or Equal to 0',
        totalExceedsActivity:
          'Total percentage should not exceed 100%. You currently have {total}% allocated for this Activity.',
        contributionMin: 'Contribution Percentage must be greater than or equal to 0',
        contributionMax: 'Contribution Percentage must be less than or equal to 100',
        contributionRequired: 'Contribution Percentage is required when Deliverable is selected',
        contributionType: 'Contribution Percentage is Required',
        duplicateDeliverable: 'Duplicate deliverable. Select a different Deliverable.',
        contributionExceeds:
          'The total contribution for deliverable exceeds 100% with the new task. It sums to {total}%.',
      },
      titles: {
        edit: 'Edit {name} Task',
        new: 'New {name} Task',
        deliverableContributions: 'Deliverable Contributions',
      },
      labels: {
        taskName: 'Task Name',
        milestone: 'Milestone',
        dependencies: 'Dependencies',
        handlers: 'Handlers',
        weightPercentage: 'Weight Percentage',
        deliverable: 'Deliverable',
        contributionPercentage: 'Contribution Percentage',
      },
      buttons: {
        addContribution: 'Add Contribution',
      },
    },
  },

  // ---- Mobile only ----
  mobile: {
    // The expandable activity cards (web accordions).
    expand: 'Expand {name}',
    collapse: 'Collapse {name}',
    // Clears a picker (web Autocomplete's clear button).
    clear: 'Clear',
    // Error fallback when the backend sends no message.
    somethingWentWrong: 'Something went wrong',
  },
};

export default wbs;
