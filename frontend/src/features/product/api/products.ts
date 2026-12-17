import api from "@/api/client";
import type {
  CreateProductRequest,
  UpdateProductRequest,
  ProductListResponse,
  ProductResponse,
} from "@/features/product/types/product";
import type { ProductFilters } from "@/features/product/types/product";
import type { Page } from "@/types/common";

export const getProducts = async (
  page = 0,
  size = 12,
  filters?: ProductFilters,
): Promise<Page<ProductListResponse>> => {
  const { data } = await api.get<Page<ProductListResponse>>("/products", {
    params: { page, size, ...filters },
  });
  return data;
};

export const getProduct = async (id: number): Promise<ProductResponse> => {
  const { data } = await api.get<ProductResponse>(`/products/${id}`);
  return data;
};

export const createProduct = async (
  product: CreateProductRequest,
  images?: File[],
): Promise<ProductResponse> => {
  const formData = new FormData();
  formData.append(
    "product",
    new Blob([JSON.stringify(product)], { type: "application/json" }),
  );
  if (images) images.forEach((img) => formData.append("images", img));
  const { data } = await api.post<ProductResponse>("/products", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
};

export const getProductBySlug = async (
  slug: string,
): Promise<ProductResponse> => {
  const { data } = await api.get<ProductResponse>(`/products/slug/${slug}`);
  return data;
};

export const updateProduct = async (
  id: number,
  data: UpdateProductRequest,
): Promise<ProductResponse> => {
  const { data: res } = await api.put<ProductResponse>(`/products/${id}`, data);
  return res;
};

export const deleteProduct = async (id: number): Promise<void> => {
  await api.delete(`/products/${id}`);
};

export const toggleProduct = async (id: number): Promise<void> => {
  await api.patch(`/products/${id}/toggle`);
};

export const addProductImage = async (
  id: number,
  image: File,
): Promise<void> => {
  const formData = new FormData();
  formData.append("image", image);
  await api.post(`/products/${id}/images`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};

export const deleteProductImage = async (
  productId: number,
  imageId: number,
): Promise<void> => {
  await api.delete(`/products/${productId}/images/${imageId}`);
};

export const getPopularProducts = async (): Promise<ProductListResponse[]> => {
  const { data } = await api.get<ProductListResponse[]>("/products/popular");
  return data;
};

export const getRelatedProducts = async (
  id: number,
): Promise<ProductListResponse[]> => {
  const { data } = await api.get<ProductListResponse[]>(
    `/products/${id}/related`,
  );
  return data;
};

export const reorderProductImages = async (
  productId: number,
  imageIds: number[],
): Promise<void> => {
  await api.patch(`/products/${productId}/images/reorder`, imageIds);
};
