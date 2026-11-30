import { useState, useCallback, useEffect } from 'react';
import { useSelector } from 'react-redux';
import { FiPlus } from 'react-icons/fi';
import Loader from '../../../components/Loader/Loader';
import ExportCsvButton from '../../../components/ExportCsvButton/ExportCsvButton';
import CatalogCsvTools from '../../../components/CatalogCsvTools/CatalogCsvTools';
import { useToast } from '../../../context/ToastContext';
import { downloadCsv, csvDate, fileStamp, rangeSuffix } from '../../../utils/csv';

import {
  useGetProductsQuery,
  useReorderProductsMutation,
  useMoveProductPositionMutation,
  useToggleProductStatusMutation,
  useLazyExportProductsQuery,
  useLazyGetProductCatalogQuery,
  useImportProductCatalogMutation,
  useDeleteAllProductsMutation,
} from '../../../store/ActionApi/productApi';
import { useGetCategoriesQuery } from '../../../store/ActionApi/categoryApi';
import { useGetSkillsQuery } from '../../../store/ActionApi/skillApi';

import Pagination       from '../../../components/Pagination/Pagination';
import ProductSearchBar from './components/ProductSearchBar';
import ProductFilters   from './components/ProductFilters';
import ProductTable     from './components/ProductTable';
import ProductModal     from './components/ProductModal';
import ConfirmDeleteModal from '../../../components/ConfirmModal/ConfirmDeleteModal';
import useProductForm   from './hooks/useProductForm';

import { PRODUCTS_PER_PAGE } from './constants/productConstants';
import './AdminProducts.scss';

// ── Default filter state ────────────────────────────────────────
const defaultFilters = {
  category:   '',
  priceRange: '',
  ageRange:   '',
  skill:      '',
  featured:   '',
  newArrival: '',
  bestSeller: '',
};

// ── Map preset priceRange to minPrice / maxPrice for the API ────
const expandPriceRange = (priceRange) => {
  switch (priceRange) {
    case 'under499':  return { minPrice: '', maxPrice: '499' };
    case 'under999':  return { minPrice: '', maxPrice: '999' };
    case 'above1000': return { minPrice: '1000', maxPrice: '' };
    default:          return { minPrice: '', maxPrice: '' };
  }
};

// ─────────────────────────────────────────────────────────────────────────────
const AdminProducts = () => {
  // ── Search state ─────────────────────────────────────────────
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Filter state ─────────────────────────────────────────────
  const [filters, setFilters] = useState({ ...defaultFilters });

  // ── Live Search effect ───────────────────────────────────────
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery !== searchInput.trim()) {
        setSearchQuery(searchInput.trim());
        setPage(1);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [searchInput, searchQuery]);

  // ── Pagination state ─────────────────────────────────────────
  const [page, setPage] = useState(1);

  // ── Data fetching ─────────────────────────────────────────────
  const { priceRange: _pr, ...restFilters } = filters;
  const { isLoading: loadingProducts } = useGetProductsQuery(
    {
      page,
      limit: PRODUCTS_PER_PAGE,
      search: searchQuery,
      ...restFilters,
      ...expandPriceRange(filters.priceRange),
    },
    { refetchOnMountOrArgChange: true }
  );
  useGetCategoriesQuery(); // pre-load categories for form select & filter dropdown

  // ── Redux selectors ───────────────────────────────────────────
  const productList   = useSelector((s) => s.product.products) || [];
  const totalPages    = useSelector((s) => s.product.totalPages);
  const totalItems    = useSelector((s) => s.product.total);
  const productsArray = Array.isArray(productList)
    ? productList
    : productList?.data || [];

  // ── Categories for filter dropdown ────────────────────────────
  const categories = useSelector((s) => s.category.categories) || [];
  const categoryList = Array.isArray(categories) ? categories : categories?.data || [];

  // ── Form / CRUD logic (custom hook) ──────────────────────────
  const {
    showModal, editing, form, errors, apiError,
    isBusy, deleting,
    categoryOptions, fileInputRef,
    setForm, clearError,
    openAdd, openEdit, closeModal,
    handleAddImages, handleRemoveImage,
    handleSubmit, handleDelete,
    productToDelete, setProductToDelete, confirmDelete,
  } = useProductForm();

  // ── Skills ──────────────────────────────────────────────────
  const { data: skillsResp } = useGetSkillsQuery();
  const skillsRaw = skillsResp?.data || skillsResp || [];
  const skillOptions = Array.isArray(skillsRaw) ? skillsRaw : [];

  // ── Reorder mutation ─────────────────────────────────────────
  const [reorderProducts] = useReorderProductsMutation();

  // ── Move position mutation (cross-page) ─────────────────────
  const [moveProductPosition, { isLoading: isMoving }] = useMoveProductPositionMutation();
  const [movingProductId, setMovingProductId] = useState(null);
  
  // ── Toggle status mutation ──────────────────────────────────────
  const [toggleProductStatus] = useToggleProductStatusMutation();

  // ── CSV export (all products; units sold / revenue for the chosen range) ──
  const { showSuccess, showError } = useToast();
  const [fetchProductsExport] = useLazyExportProductsQuery();
  const [fetchProductCatalog] = useLazyGetProductCatalogQuery();
  const [importProductCatalog] = useImportProductCatalogMutation();
  const [deleteAllProducts] = useDeleteAllProductsMutation();
  const handleExport = async ({ from, to }) => {
    try {
      const res = await fetchProductsExport({ from, to }).unwrap();
      const rows = res?.data?.products || [];
      if (!rows.length) return showError('No products to export');
      const yn = (b) => (b ? 'Yes' : 'No');
      downloadCsv(`kidroo-products${rangeSuffix(from, to)}-${fileStamp()}.csv`, [
        ['Product', 'Code', 'SKU', 'Categories', 'Price', 'MRP', 'Discount %', 'Stock', 'Active',
          'Featured', 'New arrival', 'Best seller', 'Age range', 'Rating', 'Reviews',
          from || to ? 'Units sold (range)' : 'Units sold (all time)', from || to ? 'Revenue (range)' : 'Revenue (all time)', 'Added on'],
        ...rows.map((p) => [
          p.productName, p.productCode, p.skuCode, p.categories, p.price, p.originalPrice, p.discountPercentage, p.stock, yn(p.isActive),
          yn(p.featured), yn(p.newArrival), yn(p.bestSeller), p.ageRange, p.ratings, p.numReviews,
          p.unitsSold, p.revenue, csvDate(p.createdAt),
        ]),
      ]);
      showSuccess(`Exported ${rows.length} products`);
    } catch (err) {
      showError(err?.data?.message || 'Export failed');
    }
  };

  // ── Search handlers ───────────────────────────────────────────
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  };

  const handleSearchClear = useCallback(() => {
    setSearchInput('');
    setSearchQuery('');
    setPage(1);
  }, []);

  // ── Filter handlers ───────────────────────────────────────────
  const handleFiltersChange = useCallback((newFilters) => {
    setFilters(newFilters);
    setPage(1);
  }, []);

  const handleFiltersReset = useCallback(() => {
    setFilters({ ...defaultFilters });
    setPage(1);
  }, []);

  // Count active filters
  const activeFilterCount = Object.values(filters).filter((v) => v !== '').length;

  // ── Pagination handler ────────────────────────────────────────
  const handlePageChange = useCallback((newPage) => {
    setPage(newPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // ── Reorder handler (from drag-and-drop) ─────────────────────
  const handleReorder = async (items) => {
    try {
      await reorderProducts(items).unwrap();
    } catch (err) {
      console.error('Reorder failed', err);
    }
  };

  // ── Move position handler (cross-page) ────────────────────────
  const handleMovePosition = async ({ id, targetPosition }) => {
    try {
      setMovingProductId(id);
      await moveProductPosition({ id, targetPosition }).unwrap();
    } catch (err) {
      console.error('Move position failed', err);
    } finally {
      setMovingProductId(null);
    }
  };

  const handleToggleStatus = async (product) => {
    try {
      await toggleProductStatus(product._id || product.id).unwrap();
    } catch (err) {
      console.error('Toggle status failed', err);
    }
  };

  // ─────────────────────────────────────────────────────────────
  return (
    <div className="admin-products">

      {/* ── Page header ── */}
      <div className="admin-products__header">
        <h1>Products</h1>
        <div className="admin-products__header-actions">
          <ExportCsvButton withRange rangeTitle="Sales date range for units sold / revenue (leave empty for all time)" onExport={handleExport} />
          <CatalogCsvTools
            entity="products"
            fetchCatalog={fetchProductCatalog}
            importCatalog={importProductCatalog}
            deleteAll={deleteAllProducts}
          />
          <button className="admin-btn admin-btn--primary" onClick={openAdd}>
            <FiPlus aria-hidden="true" /> Add Product
          </button>
        </div>
      </div>

      {/* ── Search bar ── */}
      <ProductSearchBar
        searchInput={searchInput}
        searchQuery={searchQuery}
        onInputChange={setSearchInput}
        onSubmit={handleSearchSubmit}
        onClear={handleSearchClear}
      />

      {/* ── Filters ── */}
      <ProductFilters
        filters={filters}
        categories={categoryList}
        skills={skillOptions}
        onChange={handleFiltersChange}
        onReset={handleFiltersReset}
        activeCount={activeFilterCount}
      />

      {/* ── Table area ── */}
      {loadingProducts ? (
        <Loader inline message="Loading products…" />
      ) : (
        <div className="admin-products__table-wrap">
          <ProductTable
            products={productsArray}
            searchQuery={searchQuery}
            deleting={deleting}
            onEdit={openEdit}
            onDelete={handleDelete}
            onReorder={handleReorder}
            onMovePosition={handleMovePosition}
            movingId={movingProductId}
            totalItems={totalItems}
            onToggleStatus={handleToggleStatus}
          />

          {/* ── Pagination ── */}
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={totalItems}
            limit={PRODUCTS_PER_PAGE}
            onPageChange={handlePageChange}
          />
        </div>
      )}

      {/* ── Add / Edit modal ── */}
      {showModal && (
        <ProductModal
          editing={editing}
          form={form}
          errors={errors}
          apiError={apiError}
          isBusy={isBusy}
          categoryOptions={categoryOptions}
          skillOptions={skillOptions}
          fileInputRef={fileInputRef}
          setForm={setForm}
          clearError={clearError}
          onSubmit={handleSubmit}
          onClose={closeModal}
          onAddImages={handleAddImages}
          onRemoveImage={handleRemoveImage}
        />
      )}

      {/* ── Delete Confirmation Modal ── */}
      <ConfirmDeleteModal
        isOpen={!!productToDelete}
        onClose={() => setProductToDelete(null)}
        onConfirm={confirmDelete}
        itemName={productToDelete?.productName || productToDelete?.name}
        title="Delete Product?"
      />

    </div>
  );
};

export default AdminProducts;
