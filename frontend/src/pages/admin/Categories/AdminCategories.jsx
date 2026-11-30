import React, { useState } from 'react';
import { useSelector } from 'react-redux';
import { FiPlus, FiSearch, FiX } from 'react-icons/fi';
import {
  useGetCategoriesQuery,
  useAddCategoryMutation,
  useUpdateCategoryMutation,
  useDeleteCategoryMutation,
  useReorderCategoriesMutation,
  useMoveCategoryPositionMutation,
  useToggleCategoryStatusMutation,
  useLazyGetCategoryCatalogQuery,
  useImportCategoryCatalogMutation,
  useDeleteAllCategoriesMutation,
} from '../../../store/ActionApi/categoryApi';
import { useToast } from '../../../context/ToastContext';

// Components
import CategoryTable from './components/CategoryTable';
import CategoryFormModal from './components/CategoryFormModal';
import ConfirmDeleteModal from '../../../components/ConfirmModal/ConfirmDeleteModal';
import CatalogCsvTools from '../../../components/CatalogCsvTools/CatalogCsvTools';
import './AdminCategories.scss';

// Simple debounce hook
function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const AdminCategories = () => {
  const [showModal, setShowModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [catToDelete, setCatToDelete] = useState(null);
  const [apiError, setApiError] = useState('');
  const { showSuccess, showError } = useToast();
  const [fetchCategoryCatalog] = useLazyGetCategoryCatalogQuery();
  const [importCategoryCatalog] = useImportCategoryCatalogMutation();
  const [deleteAllCategories] = useDeleteAllCategoriesMutation();

  // Search
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 400);

  // RTK Query hooks & Redux
  const { isLoading: loadingCategories } = useGetCategoriesQuery(
    debouncedSearch ? { search: debouncedSearch } : undefined
  );
  const [addCategory, { isLoading: adding }] = useAddCategoryMutation();
  const [updateCategory, { isLoading: updating }] = useUpdateCategoryMutation();
  const [deleteCategory, { isLoading: deleting }] = useDeleteCategoryMutation();
  const [reorderCategories] = useReorderCategoriesMutation();
  const [moveCategoryPosition, { isLoading: isMovingCategory }] = useMoveCategoryPositionMutation();
  const [toggleCategoryStatus] = useToggleCategoryStatusMutation();
  const [movingCategoryId, setMovingCategoryId] = useState(null);

  const categoryList = useSelector((state) => state.category.categories) || [];
  const isBusy = adding || updating;

  // Modal helpers
  const openAdd = () => {
    setEditingCategory(null);
    setApiError('');
    setShowModal(true);
  };

  const openEdit = (category) => {
    setEditingCategory(category);
    setApiError('');
    setShowModal(true);
  };

  const closeModal = () => setShowModal(false);

  // Submit Handler
  const handleSubmit = async (form) => {
    setApiError('');
    const fd = new FormData();
    fd.append('catagoryName', form.catagoryName);
    fd.append('slug', form.slug);
    if (form.description !== undefined) fd.append('description', form.description || '');
    if (form.content !== undefined) fd.append('content', form.content || '');
    fd.append('count', (form.count === '' || form.count === null || form.count === undefined) ? '0' : String(form.count));
    if (form.image) fd.append('image', form.image);
    if (form.icon) fd.append('icon', form.icon);

    try {
      if (editingCategory) {
        await updateCategory({ id: editingCategory._id || editingCategory.id, formData: fd }).unwrap();
        showSuccess('Category updated successfully');
      } else {
        await addCategory(fd).unwrap();
        showSuccess('Category added successfully');
      }
      closeModal();
    } catch (err) {
      const msg = err?.data?.message || 'Something went wrong. Please try again.';
      setApiError(msg);
      showError(msg);
    }
  };

  // Delete Handler
  const handleDelete = (category) => {
    setCatToDelete(category);
  };

  const confirmDelete = async () => {
    if (!catToDelete) return;
    try {
      await deleteCategory(catToDelete._id || catToDelete.id).unwrap();
      showSuccess('Category deleted successfully');
    } catch (err) {
      const msg = err?.data?.message || 'Delete failed. Please try again.';
      showError(msg);
    } finally {
      setCatToDelete(null);
    }
  };

  // Reorder Handler (from drag-and-drop)
  const handleReorder = async (items) => {
    try {
      await reorderCategories(items).unwrap();
      showSuccess('Categories reordered');
    } catch (err) {
      showError(err?.data?.message || 'Reorder failed');
    }
  };

  // Move position handler (cross-page)
  const handleMovePosition = async ({ id, targetPosition }) => {
    try {
      setMovingCategoryId(id);
      await moveCategoryPosition({ id, targetPosition }).unwrap();
      showSuccess('Category moved successfully');
    } catch (err) {
      showError(err?.data?.message || 'Move failed');
    } finally {
      setMovingCategoryId(null);
    }
  };

  // Toggle active/inactive
  const handleToggleStatus = async (category) => {
    try {
      await toggleCategoryStatus(category._id || category.id).unwrap();
      showSuccess(`Category ${category.isActive ? 'deactivated' : 'activated'}`);
    } catch (err) {
      showError(err?.data?.message || 'Toggle failed');
    }
  };

  return (
    <div className="admin-products admin-categories">
      {/* Header */}
      <div className="admin-products__header">
        <h1>Categories</h1>
        <div className="admin-products__header-actions">
          <CatalogCsvTools
            entity="categories"
            fetchCatalog={fetchCategoryCatalog}
            importCatalog={importCategoryCatalog}
            deleteAll={deleteAllCategories}
          />
          <button className="admin-btn admin-btn--primary" onClick={openAdd}>
            <FiPlus /> Add Category
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="admin-products__search-input-wrap admin-categories__search">
        <FiSearch className="admin-products__search-icon" aria-hidden="true" />
        <input
          type="text"
          className="admin-products__search-input"
          placeholder="Search categories by name, slug, description…"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        {searchInput && (
          <button className="admin-products__search-clear" onClick={() => setSearchInput('')} aria-label="Clear search">
            <FiX />
          </button>
        )}
      </div>

      {/* Table with drag-and-drop */}
      <CategoryTable
        categories={categoryList}
        loading={loadingCategories}
        onEdit={openEdit}
        onDelete={handleDelete}
        deleting={deleting}
        onReorder={handleReorder}
        onMovePosition={handleMovePosition}
        movingId={movingCategoryId}
        searchTerm={debouncedSearch}
        onToggleStatus={handleToggleStatus}
      />

      {/* Add / Edit Modal */}
      <CategoryFormModal
        isOpen={showModal}
        onClose={closeModal}
        onSubmit={handleSubmit}
        editingCategory={editingCategory}
        isSubmitting={isBusy}
        apiError={apiError}
      />

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={!!catToDelete}
        onClose={() => setCatToDelete(null)}
        onConfirm={confirmDelete}
        itemName={catToDelete?.catagoryName}
        title="Delete Category?"
      />
    </div>
  );
};

export default AdminCategories;
