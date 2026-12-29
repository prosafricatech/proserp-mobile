// Port of live-repo productAndServices/products/productServices.js. Web calls Next BFF routes
// under /api/masters/products/**; these are the upstream backend URLs those handlers call.
import { api } from '../../../client';
import { appendFile, toFormData, type PickedFile } from '../../../upload';
import type { PageResult } from '../../masters/types';
import type {
  Product,
  ProductMovement,
  ProductMutationResponse,
  ProductParams,
  ProductPayload,
  ProductPhoto,
  ProductsImportPayload,
  ProductStoreBalances,
  ProductTemplateRequest,
  SecondaryUnit,
} from './types';

type Message = { message?: string; [key: string]: any };
type Params = Record<string, unknown>;

const listOf = <T>(data: T[] | { data: T[] } | undefined) =>
  Array.isArray(data) ? data : (data?.data ?? []);

export const productsApi = {
  // ---- List and form options ----
  // Web: getList → /api/masters/products → GET /products (all query params forwarded).
  async list(params: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<Product>>('/products', { params });
    return data;
  },
  // Web: getProductParams → /api/masters/products/getProductParams → GET /product_params.
  async params() {
    const { data } = await api.get<ProductParams>('/product_params');
    return data ?? {};
  },

  // ---- Create, update, delete, merge ----
  // Web: add → /api/masters/products/add → POST /products.
  async create(product: ProductPayload) {
    const { data } = await api.post<ProductMutationResponse>('/products', product);
    return data;
  },
  // Web: update → /api/masters/products/{id}/update → PUT /products/{id}.
  async update(product: ProductPayload & { id: number }) {
    const { data } = await api.put<ProductMutationResponse>(`/products/${product.id}`, product);
    return data;
  },
  // Web: delete → /api/masters/products/{id}/delete → DELETE /products/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/products/${id}`);
    return data;
  },
  // Web: mergeProducts → /api/masters/products/mergeProducts → POST /merge-products.
  async merge(payload: { remaining_product_id: number; dissolved_products_ids: number[] }) {
    const { data } = await api.post<Message>('/merge-products', payload);
    return data;
  },

  // ---- Secondary units ----
  // Web: secondaryUnits → /api/masters/products/{id}/secondaryUnits → GET /products/{id}/secondary-units.
  async secondaryUnits(productId: number) {
    const { data } = await api.get<SecondaryUnit[] | { data: SecondaryUnit[] }>(
      `/products/${productId}/secondary-units`
    );
    return listOf(data);
  },
  // Web: addSecondaryUnit → /api/masters/products/{id}/addSecondaryUnit → POST /products/{id}/secondary-units.
  async addSecondaryUnits(payload: {
    id: number;
    secondary_units: { measurement_unit_id: number; conversion_factor: number }[];
  }) {
    const { data } = await api.post<Message>(`/products/${payload.id}/secondary-units`, payload);
    return data;
  },
  // Web: updateUnit → /api/masters/products/{id}/updateUnit → PUT /products/{id}/secondary-units.
  async updateSecondaryUnit(payload: {
    id: number;
    measurement_unit_id: number;
    conversion_factor: number;
  }) {
    const { data } = await api.put<Message>(`/products/${payload.id}/secondary-units`, payload);
    return data;
  },
  // Web: deleteUnit → /api/masters/products/{id}/deleteUnit/{unitId} → DELETE /products/{id}/secondary-units/{unitId}.
  async deleteSecondaryUnit({ productId, unitId }: { productId: number; unitId: number }) {
    const { data } = await api.delete<Message>(`/products/${productId}/secondary-units/${unitId}`);
    return data;
  },

  // ---- Photos ----
  // Web: getProductPhotos → /api/masters/products/{id}/photos → GET /products/{id}/photos.
  async photos(productId: number) {
    const { data } = await api.get<ProductPhoto[] | { data: ProductPhoto[] }>(
      `/products/${productId}/photos`
    );
    return listOf(data);
  },
  // Web: uploadProductPhotos → /api/masters/products/{id}/photos → POST /products/{id}/photos (multipart photos[]).
  async uploadPhotos({ productId, files }: { productId: number; files: PickedFile[] }) {
    const form = new FormData();
    files.forEach((file) => appendFile(form, 'photos[]', file));
    const { data } = await api.post<Message>(`/products/${productId}/photos`, form);
    return data;
  },
  // Web: setMainProductPhoto → /api/masters/products/{id}/photos/{photoId}/set-main → PATCH /products/{id}/photos/{photoId}/set-main.
  async setMainPhoto({ productId, photoId }: { productId: number; photoId: number }) {
    const { data } = await api.patch<Message>(`/products/${productId}/photos/${photoId}/set-main`);
    return data;
  },
  // Web: reorderProductPhotos → /api/masters/products/{id}/photos/reorder → PATCH /products/{id}/photos/reorder.
  async reorderPhotos({ productId, order }: { productId: number; order: number[] }) {
    const { data } = await api.patch<Message>(`/products/${productId}/photos/reorder`, { order });
    return data;
  },
  // Web: deleteProductPhoto → /api/masters/products/{id}/photos/{photoId} → DELETE /products/{id}/photos/{photoId}.
  async deletePhoto({ productId, photoId }: { productId: number; photoId: number }) {
    const { data } = await api.delete<Message>(`/products/${productId}/photos/${photoId}`);
    return data;
  },

  // ---- Excel registration ----
  // Web: downloadExcelTemplate → /api/masters/products/downloadExcelTemplate → POST /products-registration-excel-template.
  async registrationTemplate(body: ProductTemplateRequest) {
    const { data } = await api.post<ArrayBuffer>('/products-registration-excel-template', body, {
      headers: {
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      },
      responseType: 'arraybuffer',
    });
    return data;
  },
  // Web: importProductsExcel → /api/masters/products/importProductsExcel → POST /products/import_registration_excel.
  async importRegistrationExcel(payload: ProductsImportPayload) {
    const { data } = await api.post<Message>(
      '/products/import_registration_excel',
      toFormData(payload)
    );
    return data;
  },

  // ---- Stock lookups used by other procurement, POS and production forms ----
  // Web: getStoreBalances → /api/masters/products/{id}/getStoreBalances → GET /products/{id}/balances.
  async storeBalances(params: Params & { productId: number }) {
    const { data } = await api.get<ProductStoreBalances>(`/products/${params.productId}/balances`, {
      params,
    });
    return data;
  },
  // Web: getUnitCosts → /api/masters/products/{id}/getUnitCosts → GET /products/{id}/unit-costs.
  async unitCosts(params: Params & { product_id: number }) {
    const { data } = await api.get<any>(`/products/${params.product_id}/unit-costs`, { params });
    return data;
  },
  // Web: getSellingPrices → /api/masters/products/{id}/getSellingPrices → GET /products/{id}/selling-price.
  async sellingPrices(params: Params & { productId: number }) {
    const { data } = await api.get<any>(`/products/${params.productId}/selling-price`, {
      params,
    });
    return data;
  },
  // Web: getProductMovements → /api/masters/products/{id}/getProductMovements → GET /products/{id}/movements.
  async movements(params: Params & { product_id: number }) {
    const { data } = await api.get<{ movements: ProductMovement[]; [key: string]: any }>(
      `/products/${params.product_id}/movements`,
      { params }
    );
    return data;
  },
  // Web: ItemMovementDownloadExcel → /api/masters/products/{id}/ItemMovementDownloadExcel → POST /products/{id}/movements.
  async itemMovementExcel(params: Params & { product_id: number }) {
    const { data } = await api.post<ArrayBuffer>(
      `/products/${params.product_id}/movements`,
      params,
      {
        responseType: 'arraybuffer',
      }
    );
    return data;
  },
};
