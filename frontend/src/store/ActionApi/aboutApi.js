import { baseApi, API_ENDPOINTS } from '../Api';

export const aboutApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({

    // GET /api/about (public) — content + active owners
    getAboutPage: builder.query({
      query: () => API_ENDPOINTS.ABOUT,
      transformResponse: (res) => res?.data || res,
      providesTags: ['AboutPage'],
    }),

    // PUT /api/about (admin, multipart: data JSON + optional storyImage)
    updateAboutPage: builder.mutation({
      query: (formData) => ({
        url: API_ENDPOINTS.ABOUT,
        method: 'PUT',
        body: formData,
        formData: true,
      }),
      invalidatesTags: ['AboutPage'],
    }),

    // GET /api/about/owners (admin) — includes inactive owners
    getAboutOwners: builder.query({
      query: () => `${API_ENDPOINTS.ABOUT}/owners`,
      transformResponse: (res) => res?.data || res || [],
      providesTags: ['AboutOwners'],
    }),

    // POST /api/about/owners (admin, multipart)
    addAboutOwner: builder.mutation({
      query: (formData) => ({
        url: `${API_ENDPOINTS.ABOUT}/owners`,
        method: 'POST',
        body: formData,
        formData: true,
      }),
      invalidatesTags: ['AboutOwners', 'AboutPage'],
    }),

    // PUT /api/about/owners/:id (admin, multipart)
    updateAboutOwner: builder.mutation({
      query: ({ id, formData }) => ({
        url: `${API_ENDPOINTS.ABOUT}/owners/${id}`,
        method: 'PUT',
        body: formData,
        formData: true,
      }),
      invalidatesTags: ['AboutOwners', 'AboutPage'],
    }),

    // DELETE /api/about/owners/:id (admin)
    deleteAboutOwner: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.ABOUT}/owners/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['AboutOwners', 'AboutPage'],
    }),

  }),
});

export const {
  useGetAboutPageQuery,
  useUpdateAboutPageMutation,
  useGetAboutOwnersQuery,
  useAddAboutOwnerMutation,
  useUpdateAboutOwnerMutation,
  useDeleteAboutOwnerMutation,
} = aboutApi;
