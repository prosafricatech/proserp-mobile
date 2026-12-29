// Extra procurement strings (purchases) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.procurement; add only what is missing there.
// Keep keys aligned with src/i18n/sw/procurement/purchases.ts.
const purchases = {
  // PurchasesOrdersList toolbar, PurchasesOrderStatusSelector and PurchaseBillingStatusSelector.
  list: {
    title: 'Purchase Orders',
    // Web hardcodes this JumboSearch placeholder in English.
    searchPlaceholder: 'Search by order/requisition no, supplier, item...',
    status: 'Status',
    billingStatus: 'Billing Status',
    costCenters: 'Cost Centers (leave empty for all)',
    from: 'From',
    to: 'To',
    statusOptions: {
      all: 'All',
      closed: 'Closed',
      pending: 'Pending',
      partiallyReceived: 'Partially Received',
      fullyReceived: 'Fully Received',
    },
    billingOptions: {
      all: 'All',
      unbilled: 'Unbilled',
      billed: 'Billed',
    },
  },
  // PurchaseOrderListItem chips. Statuses the backend sends; any other is shown as sent.
  listItem: {
    billed: 'Billed',
    unbilled: 'Unbilled',
    statuses: {
      pending: 'Pending',
      partiallyReceived: 'Partially Received',
      fullyReceived: 'Fully Received',
      instantlyReceived: 'Instantly Received',
      completed: 'Completed',
      closed: 'Closed',
    },
  },
  // PurchaseOrderListItemAction tooltips.
  actions: {
    delete: 'Delete {orderNo}',
    reopen: 'Re-Open {orderNo}',
    close: 'Close {orderNo}',
    grnsReport: '{orderNo} GRNs Report',
    attachments: '{orderNo} Attachments',
    edit: 'Edit {orderNo}',
    receive: 'Receive {orderNo}',
    bill: 'Create Purchase Bill for {orderNo}',
    view: 'View {orderNo}',
  },
  deleteDialog: {
    title: 'Confirm Delete?',
    message: 'If you click yes, this Purchase Order will be deleted',
    yes: 'Yes',
  },
  // AttachDialog (TabbedAttachmentsDialog) and the preview's attachments section.
  attachments: {
    title: 'Attachments For {orderNo}',
    purchaseOrder: 'Purchase Order',
    requisition: 'Requisition',
    close: 'Close',
  },
  // Default labels of web CurrencySelector and StoreSelector; the unit picker has no web label.
  form: {
    currency: 'Currency',
    store: 'Store',
    unit: 'Unit',
    wholeUnit: 'This product is sold in whole units — quantity cannot be a fraction',
  },
  // Shown when the backend success response has no message.
  messages: {
    saved: 'Purchase order saved successfully',
    deleted: 'Purchase order deleted successfully',
    closed: 'Purchase order closed successfully',
    reopened: 'Purchase order re-opened successfully',
  },
  // PurchaseOrderOnScreenPreview.
  preview: {
    title: 'PURCHASE ORDER',
    attachmentsCount: 'Attachments ({count})',
    orderDate: 'Order Date',
    dateRequired: 'Date Required',
    purchaseFor: 'Purchase For',
    createdBy: 'Created By',
    reference: 'Reference',
    currency: 'Currency',
    exchangeRate: 'Exchange Rate',
    supplier: 'SUPPLIER',
    paidFrom: 'Paid From:',
    tin: 'TIN:',
    vrn: 'VRN:',
    phone: 'Phone:',
    email: 'Email:',
    orderItems: 'ORDER ITEMS',
    sn: 'S/N',
    productService: 'Product/Service',
    unit: 'Unit',
    quantity: 'Quantity',
    price: 'Price',
    priceExcl: 'Price (Excl.)',
    vat: 'VAT',
    amount: 'Amount',
    amountIncl: 'Amount (Incl.)',
    productTotal: 'Product Total',
    additionalCost: 'Additional Cost {index}',
    vatExempt: '(VAT Exempt)',
    grandTotal: 'Grand Total',
    total: 'Total',
    paymentTerms: 'Payment Terms',
    remarks: 'Remarks',
    closingDetails: 'Closing Details',
    date: 'Date',
    doneBy: 'Done By',
    attachments: 'ATTACHMENTS',
    notAvailable: 'N/A',
  },
};

export default purchases;
