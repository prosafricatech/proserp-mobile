// Extra procurement strings (storeOps) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.procurement; add only what is missing there.
// Keep keys aligned with src/i18n/sw/procurement/storeOps.ts.
const storeOps = {
  common: {
    from: 'From',
    to: 'To',
    close: 'Close',
    cancel: 'Cancel',
    yes: 'Yes',
    pdf: 'PDF',
    selectProduct: 'Select Product',
    somethingWentWrong: 'Something went wrong',
  },
  transfers: {
    typeLabel: 'Type',
    types: {
      external: 'External',
      costCenterChange: 'Cost Center Change',
      internal: 'Internal',
    },
    directionLabel: 'Direction',
    directions: {
      all: 'All',
      in: 'In',
      out: 'Out',
    },
    actions: {
      view: 'View {transferNo}',
      edit: 'Edit {transferNo}',
      receive: 'Receive {transferNo}',
      delete: 'Delete {transferNo}',
    },
    deleteDialog: {
      title: 'Confirm Delete?',
      message: 'If you click yes, this Inventory Transfer will be deleted',
    },
    trns: {
      title: 'Transfer TRNs',
      view: 'View {trnNo}',
      unreceive: 'Unreceive {trnNo}',
      unreceiveTitle: 'Unreceive Confirmation',
      unreceiveMessage: 'Are you sure you want to unreceive this transaction?',
      somethingWentWrong: 'Something went wrong.',
    },
    receiveForm: {
      costCenter: 'Cost Center:',
    },
    itemForm: {
      unit: 'Unit',
    },
    expand: 'Show details',
  },
  transferDocument: {
    title: 'INVENTORY TRANSFER',
    transferDate: 'Transfer Date',
    costCenter: 'Cost Center',
    store: 'Store',
    transferredBy: 'Transferred By',
    items: 'TRANSFER ITEMS',
    sn: 'S/N',
    product: 'Product',
    quantity: 'Quantity',
    noItems: 'No transfer items found',
    vehicleInformation: 'Vehicle Information',
    driverInformation: 'Driver Information',
    narration: 'Narration',
  },
  trnDocument: {
    title: 'TRANSFER RECEIPT NOTE',
    transferNo: 'Transfer No',
    dateReceived: 'Date Received',
    receivedBy: 'Received By',
    items: 'RECEIVED ITEMS',
    noItems: 'No items received',
    remarks: 'REMARKS',
  },
  adjustments: {
    actions: {
      view: 'View',
      edit: 'Edit',
      delete: 'Delete',
    },
    deleteDialog: {
      title: 'Confirm Stock Adjustment',
      message: 'Are you sure you want to delete this Stock Adjustment?',
    },
    excel: {
      chooseFile: 'Choose file',
      noFile: 'No file chosen',
    },
    approval: {
      title: 'Stock Adjustment Approval',
      approvalDate: 'Approval Date & Time',
      remarks: 'Remarks',
      reject: 'Reject',
      hold: 'Hold',
      approve: 'Approve',
      remarksRequired: 'Remarks are required',
      recorded: 'Stock Adjustment approval recorded',
      pendingLevelNotFound: 'Pending approval level not found',
    },
  },
  adjustmentDocument: {
    title: 'STOCK ADJUSTMENT',
    adjustmentDate: 'Adjustment Date',
    store: 'Store',
    costCenter: 'Cost Center',
    unit: 'Unit',
    qtyBefore: 'Qty Before',
    qtyAfter: 'Qty After',
    stockChange: 'Stock Change',
    unitCost: 'Unit Cost',
    valueChange: 'Value Change',
    noItems: 'No adjustment items found',
    totalValueChange: 'Total Value Change',
    adjustmentReason: 'Adjustment Reason',
    postedBy: 'Posted By',
    narration: 'Narration',
  },
};

export default storeOps;
