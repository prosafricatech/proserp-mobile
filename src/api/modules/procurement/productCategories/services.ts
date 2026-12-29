// Port of live-repo productAndServices/productCategories/productCategoryServices.js. Web calls
// /api/masters/products/product_categories/**; these are the backend URLs those handlers call.
import { api } from '../../../client';
import type { PageResult } from '../../masters/types';
import type { ProductCategory, ProductCategoryOption, ProductCategoryPayload } from './types';

type Message = { message?: string; [key: string]: any };

export const productCategoriesApi = {
  // Web: getList → /api/masters/products/product_categories → GET /product_categories (keyword, page and limit only).
  async list({ keyword, page, limit }: { page: number; limit: number; keyword?: string }) {
    const { data } = await api.get<PageResult<ProductCategory>>('/product_categories', {
      params: { keyword: keyword ?? '', page, limit },
    });
    return data;
  },
  // Web: getCategoryOptions → /api/masters/products/product_categories/getCategoryOptions → GET /product_category_options.
  async options() {
    const { data } = await api.get<ProductCategoryOption[] | { data: ProductCategoryOption[] }>(
      '/product_category_options'
    );
    return Array.isArray(data) ? data : (data?.data ?? []);
  },
  // Web: add → /api/masters/products/product_categories/add → POST /product_categories.
  async create(category: ProductCategoryPayload) {
    const { data } = await api.post<Message>('/product_categories', category);
    return data;
  },
  // Web: update → /api/masters/products/product_categories/{id}/update → PUT /product_categories/{id}.
  async update(category: ProductCategoryPayload & { id: number }) {
    const { data } = await api.put<Message>(`/product_categories/${category.id}`, category);
    return data;
  },
  // Web: delete → /api/masters/products/product_categories/{id}/delete → DELETE /product_categories/{id}.
  async remove(id: number) {
    const { data } = await api.delete<Message>(`/product_categories/${id}`);
    return data;
  },
};
