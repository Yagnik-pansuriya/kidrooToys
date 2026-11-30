import { baseApi, API_ENDPOINTS } from '../Api';
import { setProducts, setPaginationMeta } from '../ReducerApi/productSlice';

export const productApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({

    // GET /api/products?page=1&limit=10&search=...&category=...&minPrice=...&maxPrice=...&featured=...&newArrival=...&bestSeller=...
    getProducts: builder.query({
      query: ({ page = 1, limit = 10, search = '', category = '', minPrice = '', maxPrice = '', featured = '', newArrival = '', bestSeller = '', ageRange = '', skill = '', isActive = '' } = {}) => {
        const params = new URLSearchParams({ page, limit });
        if (search.trim())   params.append('search', search.trim());
        if (category)        params.append('category', category);
        if (minPrice !== '')  params.append('minPrice', minPrice);
        if (maxPrice !== '')  params.append('maxPrice', maxPrice);
        if (featured !== '')  params.append('featured', featured);
        if (newArrival !== '') params.append('newArrival', newArrival);
        if (bestSeller !== '') params.append('bestSeller', bestSeller);
        if (ageRange !== '')  params.append('ageRange', ageRange);
        if (skill !== '')     params.append('skill', skill);
        if (isActive !== '')  params.append('isActive', isActive);
        return `${API_ENDPOINTS.PRODUCTS}?${params.toString()}`;
      },
      providesTags: ['Products'],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          const { data: resp } = await queryFulfilled;
          // Backend sendSuccessResponse wraps as: { success, data: { data: [...], total, page, limit } }
          const inner = resp?.data || resp;
          const productsArray = Array.isArray(inner?.data) ? inner.data
            : Array.isArray(inner) ? inner : [];
          const total      = Number(inner?.total) || productsArray.length;
          const limit      = Number(inner?.limit) || Number(arg?.limit) || 10;
          const page       = Number(inner?.page)  || Number(arg?.page)  || 1;
          const totalPages = Math.ceil(total / limit) || 1;

          dispatch(setProducts(productsArray));
          dispatch(setPaginationMeta({ total, totalPages, currentPage: page, limit }));
        } catch (err) {
          console.error('Failed to load products', err);
        }
      },
    }),

    // GET /api/products?onSale=true — biggest live discounts (for the Offers page; no product-slice side effects)
    getDealProducts: builder.query({
      query: ({ limit = 8 } = {}) => `${API_ENDPOINTS.PRODUCTS}?onSale=true&isActive=true&sort=-discountPercentage&limit=${limit}`,
      transformResponse: (resp) => {
        const inner = resp?.data || resp;
        return Array.isArray(inner?.data) ? inner.data : Array.isArray(inner) ? inner : [];
      },
      providesTags: ['Products'],
    }),

    // POST /api/products  (multipart/form-data)
    addProduct: builder.mutation({
      query: (formData) => ({
        url: API_ENDPOINTS.PRODUCTS,
        method: 'POST',
        body: formData,
        formData: true,
      }),
      invalidatesTags: ['Products'],
    }),

    // PUT /api/products/:id
    updateProduct: builder.mutation({
      query: ({ id, formData }) => ({
        url: `${API_ENDPOINTS.PRODUCTS}/${id}`,
        method: 'PUT',
        body: formData,
        formData: true,
      }),
      invalidatesTags: ['Products'],
    }),

    // DELETE /api/products/:id
    deleteProduct: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.PRODUCTS}/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Products'],
    }),

    reorderProducts: builder.mutation({
      query: (items) => ({
        url: `${API_ENDPOINTS.PRODUCTS}/reorder`,
        method: 'PUT',
        body: { items },
      }),
      invalidatesTags: ['Products'],
    }),

    moveProductPosition: builder.mutation({
      query: ({ id, targetPosition }) => ({
        url: `${API_ENDPOINTS.PRODUCTS}/move-position`,
        method: 'PUT',
        body: { id, targetPosition },
      }),
      invalidatesTags: ['Products'],
    }),

    toggleProductStatus: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.PRODUCTS}/${id}/toggle-status`,
        method: 'PATCH',
      }),
      invalidatesTags: ['Products'],
    }),

    // GET /api/products/:id (single product detail)
    getProductById: builder.query({
      query: (id) => `${API_ENDPOINTS.PRODUCTS}/${id}`,
      providesTags: (result, error, id) => [{ type: 'Products', id }],
    }),

    // GET /api/products/:id/related (products sharing the same product code)
    getRelatedProducts: builder.query({
      query: (id) => `${API_ENDPOINTS.PRODUCTS}/${id}/related`,
      providesTags: (result, error, id) => [{ type: 'Products', id: `related-${id}` }],
    }),

    // GET /api/products/export (admin) — all products with units sold / revenue for the range
    exportProducts: builder.query({
      query: ({ from, to } = {}) => {
        const sp = new URLSearchParams();
        if (from) sp.set('from', from);
        if (to) sp.set('to', to);
        const qs = sp.toString();
        return `${API_ENDPOINTS.PRODUCTS}/export${qs ? `?${qs}` : ''}`;
      },
      keepUnusedDataFor: 0,
    }),


    // Full catalogue for the CSV round trip (admin) — every editable field, keyed by column
    getProductCatalog: builder.query({
      query: () => `${API_ENDPOINTS.PRODUCTS}/catalog`,
      keepUnusedDataFor: 0,
    }),

    // POST rows parsed from the CSV; dryRun only checks and returns the summary
    importProductCatalog: builder.mutation({
      query: ({ rows, dryRun }) => ({
        url: `${API_ENDPOINTS.PRODUCTS}/catalog/import`,
        method: 'POST',
        body: { rows, dryRun },
      }),
      invalidatesTags: (result) => (result?.data?.applied ? ['Products'] : []),
    }),

    deleteAllProducts: builder.mutation({
      query: () => ({
        url: `${API_ENDPOINTS.PRODUCTS}/catalog`,
        method: 'DELETE',
        body: { confirm: 'DELETE ALL PRODUCTS' },
      }),
      invalidatesTags: ['Products'],
    }),

  }),
});

export const {
  useGetProductsQuery,
  useGetDealProductsQuery,
  useGetProductByIdQuery,
  useGetRelatedProductsQuery,
  useAddProductMutation,
  useUpdateProductMutation,
  useDeleteProductMutation,
  useReorderProductsMutation,
  useMoveProductPositionMutation,
  useToggleProductStatusMutation,
  useLazyExportProductsQuery,
  useLazyGetProductCatalogQuery,
  useImportProductCatalogMutation,
  useDeleteAllProductsMutation,
} = productApi;
