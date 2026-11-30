/* eslint-disable react/prop-types */
import { useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import { FiDownload, FiUpload, FiTrash2, FiLoader, FiAlertTriangle, FiCheckCircle } from 'react-icons/fi';
import { useToast } from '../../context/ToastContext';
import { downloadCsv, csvToObjects, fileStamp } from '../../utils/csv';
import '../ConfirmModal/ConfirmDeleteModal.scss';
import './CatalogCsvTools.scss';

/**
 * Admin catalogue CSV round trip: download every editable field, import the edited
 * file back (checked first, then applied), and "delete all" for a clean re-import.
 * The backend (controller/catalogCsvController.ts) owns the column format.
 *
 * `entity` is "products" or "categories"; the three callbacks are RTK Query triggers.
 */
const CatalogCsvTools = ({ entity, fetchCatalog, importCatalog, deleteAll }) => {
  const { showSuccess, showError } = useToast();
  const isAdmin = useSelector((state) => state.auth.user?.role === 'admin');
  const fileRef = useRef(null);
  const [busy, setBusy] = useState('');
  const [pending, setPending] = useState(null); // { fileName, rows, summary }
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');

  const confirmWord = `DELETE ALL ${entity.toUpperCase()}`;

  const handleDownload = async () => {
    setBusy('download');
    try {
      const res = await fetchCatalog().unwrap();
      const { columns = [], rows = [] } = res?.data || {};
      if (!rows.length) return showError(`No ${entity} to export`);
      downloadCsv(`kidroo-${entity}-catalog-${fileStamp()}.csv`, [columns, ...rows.map((r) => columns.map((c) => r[c]))]);
      showSuccess(`Downloaded ${rows.length} ${entity}`);
    } catch (err) {
      showError(err?.data?.message || 'Download failed');
    } finally {
      setBusy('');
    }
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('check');
    try {
      const rows = csvToObjects(await file.text());
      if (!rows.length) return showError('The file has no data rows');
      const res = await importCatalog({ rows, dryRun: true }).unwrap();
      setPending({ fileName: file.name, rows, summary: res?.data });
    } catch (err) {
      showError(err?.data?.message || 'Could not read the file');
    } finally {
      setBusy('');
    }
  };

  const applyImport = async () => {
    setBusy('import');
    try {
      const res = await importCatalog({ rows: pending.rows, dryRun: false }).unwrap();
      const s = res?.data || {};
      if (s.applied) {
        showSuccess(`Imported: ${s.toUpdate} updated, ${s.toCreate} added`);
        setPending(null);
      } else {
        setPending({ ...pending, summary: s });
      }
    } catch (err) {
      showError(err?.data?.message || 'Import failed');
    } finally {
      setBusy('');
    }
  };

  const handleDeleteAll = async () => {
    setBusy('delete');
    try {
      const res = await deleteAll().unwrap();
      showSuccess(res?.message || `All ${entity} deleted`);
      setDeleteOpen(false);
      setConfirmText('');
    } catch (err) {
      showError(err?.data?.message || 'Delete failed');
    } finally {
      setBusy('');
    }
  };

  const summary = pending?.summary;
  const errors = summary?.errors || [];
  const warnings = summary?.warnings || [];

  return (
    <div className="catalog-csv">
      <button type="button" className="catalog-csv__btn" onClick={handleDownload} disabled={!!busy}
        title={`All ${entity} with every editable field — edit in Excel and import back`}>
        {busy === 'download' ? <FiLoader className="catalog-csv__spin" /> : <FiDownload />} Download catalogue
      </button>
      <button type="button" className="catalog-csv__btn" onClick={() => fileRef.current?.click()} disabled={!!busy}>
        {busy === 'check' ? <FiLoader className="catalog-csv__spin" /> : <FiUpload />} Import CSV
      </button>
      <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={handleFile} />
      {isAdmin && (
        <button type="button" className="catalog-csv__btn catalog-csv__btn--danger" onClick={() => setDeleteOpen(true)} disabled={!!busy}>
          <FiTrash2 /> Delete all
        </button>
      )}

      {pending && (
        <div className="confirm-modal-overlay">
          <div className="confirm-modal catalog-csv__modal" role="dialog" aria-labelledby="catalog-import-title">
            <span className={`confirm-modal__icon${errors.length ? '' : ' catalog-csv__icon--ok'}`} aria-hidden="true">
              {errors.length ? <FiAlertTriangle /> : <FiCheckCircle />}
            </span>
            <h3 className="confirm-modal__title" id="catalog-import-title">Import {pending.fileName}</h3>
            <ul className="catalog-csv__stats">
              <li><strong>{summary.toUpdate}</strong> {entity} will be updated</li>
              <li><strong>{summary.toCreate}</strong> new {entity} will be added</li>
              {summary.notInFile > 0 && <li><strong>{summary.notInFile}</strong> existing {entity} are not in the file (left unchanged)</li>}
            </ul>
            {errors.length > 0 && (
              <>
                <p className="catalog-csv__heading catalog-csv__heading--error">
                  {errors.length} row{errors.length > 1 ? 's have' : ' has'} errors — fix the file and import again. Nothing was changed.
                </p>
                <ul className="catalog-csv__issues">
                  {errors.slice(0, 50).map((e) => <li key={`e${e.row}${e.message}`}>Row {e.row}: {e.message}</li>)}
                </ul>
              </>
            )}
            {warnings.length > 0 && (
              <>
                <p className="catalog-csv__heading">Warnings</p>
                <ul className="catalog-csv__issues catalog-csv__issues--warn">
                  {warnings.slice(0, 50).map((w) => <li key={`w${w.row}${w.message}`}>Row {w.row}: {w.message}</li>)}
                </ul>
              </>
            )}
            <div className="confirm-modal__actions">
              <button className="admin-btn admin-btn--secondary" onClick={() => setPending(null)} disabled={busy === 'import'}>
                {errors.length ? 'Close' : 'Cancel'}
              </button>
              {!errors.length && (
                <button className="admin-btn admin-btn--primary" onClick={applyImport} disabled={busy === 'import'}>
                  {busy === 'import' ? 'Importing…' : 'Import now'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {deleteOpen && (
        <div className="confirm-modal-overlay">
          <div className="confirm-modal" role="alertdialog" aria-labelledby="catalog-delete-title">
            <span className="confirm-modal__icon" aria-hidden="true"><FiAlertTriangle /></span>
            <h3 className="confirm-modal__title" id="catalog-delete-title">Delete all {entity}?</h3>
            <p className="confirm-modal__message">
              Every {entity.replace(/s$/, '')} disappears from the shop right away. <strong>Download the catalogue first</strong> — importing
              that file brings them back with the same IDs and URLs, so orders and reviews stay linked.
            </p>
            <label className="catalog-csv__confirm">
              Type <strong>{confirmWord}</strong> to confirm
              <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoComplete="off" />
            </label>
            <div className="confirm-modal__actions">
              <button className="admin-btn admin-btn--secondary" onClick={() => { setDeleteOpen(false); setConfirmText(''); }} disabled={busy === 'delete'}>
                Cancel
              </button>
              <button className="admin-btn admin-btn--danger" onClick={handleDeleteAll} disabled={confirmText !== confirmWord || busy === 'delete'}>
                {busy === 'delete' ? 'Deleting…' : 'Delete all'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CatalogCsvTools;
