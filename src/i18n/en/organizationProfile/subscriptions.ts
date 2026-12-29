// Organization profile strings: the Subscriptions tab (list and the add / edit form).
// Read as dictionary.organizationProfile.subscriptions. Owner: C3 (Subscriptions tab).
// Keep keys aligned with src/i18n/sw/organizationProfile/subscriptions.ts.
const subscriptions = {
  // ---- Copied from web dictionary.organizations.profile.subscriptionsTab
  // (src/dictionaries/en/organizations/organizations.json). ----
  buttons: {
    addSubscription: 'Add Subscription',
    edit: 'Edit',
    delete: 'Delete',
    confirmDelete: {
      title: 'Delete {subscriptionNo}?',
      content: 'Are you sure you want to delete this subscription?',
    },
  },
  labels: {
    subscriptionNo: 'Subscription No',
    organizationName: 'Organization Name',
    subscriptionValue: 'Subscription Value',
    createdOn: 'Created On',
    dateRange: 'Date Range',
    successor: 'Successor',
    status: 'Status',
    modules: 'Modules',
    moduleRate: 'Module Rate',
    additionalFeatures: 'Additional Features',
    monthlyRate: 'Monthly Rate',
    quantity: 'Quantity',
    amount: 'Amount',
    modulesMonthlyCost: 'Modules Monthly Cost',
    featuresMonthlyCost: 'Additional Features Monthly Cost',
  },
  messages: {
    noSubscriptions:
      "You don't have any active subscriptions. Please subscribe to the modules you need to prevent any inconveniences.",
    deleteSuccess: 'Subscription deleted successfully',
    deleteError: 'Error deleting subscription',
    editSuccess: 'Subscription updated successfully',
    editError: 'Error updating subscription',
  },
  status: {
    active: 'Active',
    expired: 'Expired',
    pending: 'Pending',
    renewed: 'Renewed',
  },
  // ---- Mobile: screen reader labels of a subscription card's expand button (web shows + / -). ----
  accessibility: {
    expand: 'Show subscription details',
    collapse: 'Hide subscription details',
  },
  form: {
    errors: {
      validation: {
        modules: {
          required: 'Please select at least one module.',
          invalidSelection: 'The selected module(s) are not valid.',
        },
        months: {
          required: 'Please specify the subscription duration.',
          positive: 'Duration must be a positive number.',
          minimum: {
            default: 'Minimum subscription duration is {min} months.',
            prosAfrican: 'Subscription must be at least {min} month(s).',
          },
        },
        gracePeriod: {
          positive: 'Grace period cannot be negative.',
          maximum: 'Grace period cannot exceed {max} days.',
        },
        organization: {
          required: 'Please select an organization.',
          invalid: 'The selected organization is not valid.',
        },
        startDate: {
          required: 'Start date is required.',
          invalid: 'Please enter a valid start date.',
        },
        additionalFeatures: {
          invalid: 'One or more selected features are invalid.',
        },
      },
      api: {
        createFailed: 'Failed to create the subscription. Please try again.',
        updateFailed: 'Failed to update the subscription. Please try again.',
        notFound: 'The requested subscription could not be found.',
      },
    },
    messages: {
      createSuccess: 'Subscription created successfully.',
      edit: 'Edit',
      new: 'Add New Subscription',
      updateSuccess: 'Subscription updated successfully.',
      deleteSuccess: 'Subscription deleted successfully.',
    },
    labels: {
      organization: 'Organization',
      months: 'Subscription Duration (months)',
      gracePeriod: 'Grace Period (days)',
      startDate: 'Start Date',
      modules: 'Modules',
      additionalFeatures: 'Additional Features',
      additionalFeatureInfoMessage: 'Please select at least one module to get additional features.',
      additionalFeatureQuantity: 'Quantity',
      monthlyRate: 'Monthly Rate',
      additionalFeatureRate: 'Monthly Feature Rate',
      monthlyAmount: 'Monthly Amount',
      additionalFeatureAmount: 'Amount',
      additionalFeatureMonthlyCostLabel: 'Additional Features Monthly Cost',
      modulesMonthlyCost: 'Modules Monthly Cost',
      totalMonthlyRate: 'Monthly Total',
      grandTotal: 'Grand Total',
      // Mobile: web hardcodes this label in English.
      remarks: 'Remarks',
    },
    // ---- Copied from web dictionary.commons (close, previous, next) and dictionary.forms
    // (submit), which the form's buttons use. ----
    buttons: {
      close: 'Close',
      previous: 'Previous',
      next: 'Next',
      submit: 'Submit',
    },
    helpTexts: {
      additionalFeatureQuantity: 'Specify how many units of the feature you need.',
      additionalFeatureAmount: 'The total cost for this feature based on your units.',
      additionalFeatureMonthlyCostLabel: 'Total monthly cost for all selected additional features.',
      additionalFeatureRate: 'Cost of a single unit of this feature per month.',
      months: 'This defines how long the subscription will remain active.',
      gracePeriod: 'Optional grace period after the subscription ends.',
      startDate: 'The date when the subscription becomes effective.',
      modules: 'Core functionalities included in the subscription.',
      additionalFeatures: 'Optional add-ons that enhance capabilities.',
      monthlyRate: 'The monthly subscription fee for this module.',
      grandTotal: 'The final total including all subscription costs.',
      monthlyTotal: 'The total monthly cost for this subscription.',
      modulesMonthlyCost: 'Total cost per month for the selected modules.',
    },
  },
};

export default subscriptions;
