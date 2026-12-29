// Extra POS strings (deliveries) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.pos; add only what is missing there.
// Keep keys aligned with src/i18n/sw/pos/deliveries.ts.
const deliveries = {
  // Shared by the dispatch and receipt tabs: web tooltips, confirmation dialogs and snackbars.
  common: {
    attachments: '{number} Attachments',
    edit: 'Edit {number}',
    delete: 'Delete {number}',
    deleteTitle: 'Delete Confirmation',
    yes: 'Yes',
    close: 'Close',
    notAvailable: 'N/A',
    failed: 'Something went wrong',
  },
  // SaleDeliveryNotes and the Dispatch button web keeps in SalesListItemTabs.
  dispatches: {
    dispatchSale: 'Dispatch {saleNo}',
    noDispatch: 'No dispatch found',
    viewDispatch: 'View Dispatch {deliveryNo}',
    viewDeliveryNote: 'View Delivery Note {deliveryNo}',
    deleteMessage: 'Are you sure you want to Delete this Delivery Note?',
    // Fallbacks when the backend sends no message.
    dispatched: 'Sale dispatched successfully',
    updated: 'Delivery note updated successfully',
    deleted: 'Delivery note deleted successfully',
  },
  // SalesDispatchForm (web StoreSelector default label).
  dispatchForm: {
    store: 'Store',
  },
  // DispatchOnScreen / DeliveryNoteOnScreen and the A4 / 80mm switch of the delivery note PDF.
  document: {
    deliveryNote: 'DELIVERY NOTE',
    saleDispatch: 'SALE DISPATCH',
    dispatchDate: 'Dispatch Date',
    dispatchedBy: 'Dispatched By',
    dispatchFrom: 'Dispatch From',
    from: 'From',
    destination: 'Destination',
    deliverTo: 'Deliver To',
    tin: 'TIN',
    vrn: 'VRN',
    phone: 'Phone',
    email: 'Email',
    productService: 'Product/Service',
    unit: 'Unit',
    quantity: 'Quantity',
    store: 'Store',
    vehicleInformation: 'Vehicle Information',
    driverInformation: 'Driver Information',
    remarks: 'Remarks',
    a4: 'A4',
    thermal: '80mm',
  },
  // Web reports/operationsReports.json saleDispatchReport (not in the mobile dictionary), plus
  // the DispatchReportOnScreen summary and the dialog title web hardcodes.
  dispatchReport: {
    title: 'SALES DISPATCH REPORT',
    asAt: 'As at',
    sn: 'S/N',
    products: 'Products',
    unit: 'Unit',
    ordered: 'Ordered',
    balance: 'Balance',
    noItems: 'No dispatch items found',
    totalOrders: 'Total Orders: {count}',
    totalDispatches: 'Total Dispatches: {count}',
    dialogTitle: 'Dispatch Report For {saleNo}',
  },
  // SaleReceipts, SaleReceiptItemAction and the Receipt button web keeps in SalesListItemTabs.
  receipts: {
    receiptFor: 'Receipt For {saleNo}',
    noReceipts: 'No Receipts Found',
    view: 'View {voucherNo}',
    deleteMessage: 'Are you sure you want to Delete this Receipt?',
    // Web CurrencySelector default label.
    currency: 'Currency',
    // Fallbacks when the backend sends no message.
    created: 'Receipt created successfully',
    deleted: 'Receipt deleted successfully',
  },
};

export default deliveries;
