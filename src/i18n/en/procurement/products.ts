// Extra procurement strings (products) that web hardcodes in JSX or that mobile needs.
// Web dictionary strings live in dictionary.procurement; add only what is missing there.
// Keep keys aligned with src/i18n/sw/procurement/products.ts.
const products = {
  // Web UnauthorizedAccess / UnsubscribedAccess (hardcoded English on web).
  access: {
    unauthorized: 'You do not have permission to access the requested page!',
    unsubscribed: 'Your organization has not subscribed to {modules}',
    goToDashboard: 'Go to Dashboard',
  },
  actions: {
    productActions: 'Product Actions',
    editProduct: 'Edit Product',
    editService: 'Edit Service',
    deleteFailed: 'Failed to delete product',
    clear: 'Clear',
  },
  tabs: {
    pictures: 'Pictures',
  },
  // Web ProductGallery (hardcoded English on web).
  gallery: {
    photoCount: '{count} photo',
    photosCount: '{count} photos',
    addPhotos: 'Add Photos',
    main: 'Main',
    noPhotos: 'No photos yet.',
    noPhotosHint: ' Tap "Add Photos" to upload.',
    selectPhotos: 'Tap to select photos',
    photoTypes: 'JPG, PNG, GIF, BMP, WEBP · max 10 MB each · multiple allowed',
    permissionDenied: 'Allow photo access in Settings to add product photos.',
    cancel: 'Cancel',
    upload: 'Upload',
    uploadCount: 'Upload ({count})',
    removePhoto: 'Remove photo',
    deleteTitle: 'Delete Photo',
    deleteContent: 'Are you sure you want to delete this photo? This action cannot be undone.',
    delete: 'Delete',
    uploadSuccess: 'Photos uploaded successfully',
    uploadFailed: 'Upload failed',
    setMainSuccess: 'Main photo updated',
    setMainFailed: 'Failed to set main',
    deleteSuccess: 'Photo deleted',
    deleteFailed: 'Failed to delete',
    reorderSuccess: 'Order saved',
    reorderFailed: 'Failed to reorder',
    moveEarlier: 'Move earlier',
    moveLater: 'Move later',
    previous: 'Previous photo',
    next: 'Next photo',
    close: 'Close',
    counter: '{current} / {total}',
    photo: 'Product photo',
  },
  secondaryUnits: {
    deleteFailed: 'Failed to delete unit',
  },
  // Web ExcelTemplateDownloadTab / CostCenterSelector withNotSpecified.
  excelTemplate: {
    withStock: 'With Stock',
    withAverageCost: 'With Average Cost',
    costCenter: 'Cost Center',
    notSpecified: 'Not Specified',
  },
  // Web ProductsExcelImport: the browser file input's own texts.
  excelImport: {
    chooseFile: 'Choose File',
    noFileChosen: 'No file chosen',
    fileRequired: 'Please select a file',
  },
};

export default products;
