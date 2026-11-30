import { useState, useEffect } from 'react';
import {
  FiSave, FiLoader, FiPlus, FiTrash2, FiEdit2, FiX, FiImage, FiExternalLink,
  FiInfo, FiBookOpen, FiBarChart2, FiUsers, FiFlag, FiHeart, FiMousePointer, FiSearch, FiArrowUp, FiArrowDown,
} from 'react-icons/fi';
import Loader from '../../../components/Loader/Loader';
import ConfirmDeleteModal from '../../../components/ConfirmModal/ConfirmDeleteModal';
import { useToast } from '../../../context/ToastContext';
import {
  useGetAboutPageQuery,
  useUpdateAboutPageMutation,
  useGetAboutOwnersQuery,
  useAddAboutOwnerMutation,
  useUpdateAboutOwnerMutation,
  useDeleteAboutOwnerMutation,
} from '../../../store/ActionApi/aboutApi';
import './AdminAboutPage.scss';

// Field definitions for the repeatable lists (stats, milestones, values)
const LISTS = {
  stats: {
    blank: { icon: '', value: 0, suffix: '+', label: '' },
    max: 8,
    fields: [
      { key: 'icon', label: 'Icon (emoji)', width: 'xs' },
      { key: 'value', label: 'Number', type: 'number', width: 'sm' },
      { key: 'suffix', label: 'Suffix', width: 'xs', placeholder: '+' },
      { key: 'label', label: 'Label', placeholder: 'e.g. Happy Customers' },
    ],
  },
  milestones: {
    blank: { year: String(new Date().getFullYear()), title: '', description: '' },
    max: 20,
    fields: [
      { key: 'year', label: 'Year', width: 'sm' },
      { key: 'title', label: 'Title' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },
  values: {
    blank: { icon: '', title: '', description: '' },
    max: 12,
    fields: [
      { key: 'icon', label: 'Icon (emoji)', width: 'xs' },
      { key: 'title', label: 'Title' },
      { key: 'description', label: 'Description', type: 'textarea', full: true },
    ],
  },
};

const emptyOwner = {
  name: '', role: 'Founder & Owner', bio: '', email: '', phone: '', instagram: '', linkedin: '',
  order: 0, isActive: true, imageFile: null, imageUrl: '', existingImage: '', removeImage: false,
};

// One blob URL per picked file (not per render)
const pickImage = (e) => {
  const file = e.target.files[0] || null;
  return { file, url: file ? URL.createObjectURL(file) : '' };
};

const toForm = (page) => ({
  foundedYear: page.foundedYear || 2025,
  hero: { eyebrow: '', title: '', subtitle: '', ...page.hero },
  story: { heading: '', content: '', imageAlt: '', ...page.story },
  stats: page.stats || [],
  ownersSection: { heading: '', subtitle: '', ...page.ownersSection },
  milestones: page.milestones || [],
  values: page.values || [],
  cta: { heading: '', text: '', buttonText: '', buttonUrl: '/shop', ...page.cta },
  seo: { title: '', description: '', keywords: '', ...page.seo },
});

const Field = ({ label, hint, max, value, onChange, type = 'text', rows = 3, ...rest }) => (
  <div className="admin-field">
    <label>
      {label}
      {max && <span className={`about-admin__count${String(value || '').length > max ? ' about-admin__count--over' : ''}`}>{String(value || '').length}/{max}</span>}
    </label>
    {type === 'textarea'
      ? <textarea rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
      : <input type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />}
    {hint && <small className="admin-field__hint">{hint}</small>}
  </div>
);

const RepeatList = ({ name, items, onChange, addLabel }) => {
  const { fields, blank, max } = LISTS[name];
  const update = (i, key, val) => onChange(items.map((it, j) => (j === i ? { ...it, [key]: val } : it)));
  const move = (i, dir) => {
    const next = [...items];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    onChange(next);
  };

  return (
    <div className="repeat-list">
      {items.length === 0 && <p className="repeat-list__empty">Nothing added yet — this section is hidden on the site.</p>}
      {items.map((item, i) => (
        <div className="repeat-list__row" key={i}>
          <div className="repeat-list__fields">
            {fields.map((f) => (
              <div key={f.key} className={`admin-field repeat-list__field${f.width ? ` repeat-list__field--${f.width}` : ''}${f.full ? ' repeat-list__field--full' : ''}`}>
                <label>{f.label}</label>
                {f.type === 'textarea'
                  ? <textarea rows={2} value={item[f.key] ?? ''} onChange={(e) => update(i, f.key, e.target.value)} />
                  : <input type={f.type || 'text'} min={f.type === 'number' ? 0 : undefined} value={item[f.key] ?? ''} placeholder={f.placeholder} onChange={(e) => update(i, f.key, e.target.value)} />}
              </div>
            ))}
          </div>
          <div className="repeat-list__actions">
            <button type="button" className="admin-action-btn" disabled={i === 0} onClick={() => move(i, -1)} title="Move up"><FiArrowUp /></button>
            <button type="button" className="admin-action-btn" disabled={i === items.length - 1} onClick={() => move(i, 1)} title="Move down"><FiArrowDown /></button>
            <button type="button" className="admin-action-btn admin-action-btn--delete" onClick={() => onChange(items.filter((_, j) => j !== i))} title="Remove"><FiTrash2 /></button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <button type="button" className="admin-btn admin-btn--secondary" onClick={() => onChange([...items, { ...blank }])}>
          <FiPlus /> {addLabel}
        </button>
      )}
    </div>
  );
};

const Card = ({ icon, title, desc, full, children }) => (
  <section className={`about-admin__card${full ? ' about-admin__card--full' : ''}`}>
    <h2 className="about-admin__card-title">{icon} {title}</h2>
    {desc && <p className="about-admin__card-desc">{desc}</p>}
    {children}
  </section>
);

const AdminAboutPage = () => {
  const { showSuccess, showError } = useToast();
  const { data: page, isLoading } = useGetAboutPageQuery();
  const { data: owners = [], isFetching: ownersLoading } = useGetAboutOwnersQuery();
  const [updatePage, { isLoading: saving }] = useUpdateAboutPageMutation();
  const [addOwner] = useAddAboutOwnerMutation();
  const [updateOwner] = useUpdateAboutOwnerMutation();
  const [deleteOwner] = useDeleteAboutOwnerMutation();

  const [form, setForm] = useState(null);
  const [storyImage, setStoryImage] = useState({ file: null, url: '' });
  const [removeStoryImage, setRemoveStoryImage] = useState(false);

  const [ownerModal, setOwnerModal] = useState(false);
  const [editingOwner, setEditingOwner] = useState(null);
  const [ownerForm, setOwnerForm] = useState(emptyOwner);
  const [ownerSaving, setOwnerSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    if (page) setForm(toForm(page));
  }, [page]);

  if (isLoading || !form) return <Loader inline message="Loading About Page…" />;

  const set = (section, key) => (val) => setForm((p) => ({ ...p, [section]: { ...p[section], [key]: val } }));
  const setList = (name) => (items) => setForm((p) => ({ ...p, [name]: items }));

  const storyPreview = storyImage.url || (!removeStoryImage && page?.story?.image) || '';

  const handleSave = async () => {
    const { story, ...rest } = form;
    const data = {
      ...rest,
      foundedYear: Number(form.foundedYear),
      story: { heading: story.heading, content: story.content, imageAlt: story.imageAlt },
      stats: form.stats.map((s) => ({ ...s, value: Number(s.value) || 0 })),
    };
    const fd = new FormData();
    fd.append('data', JSON.stringify(data));
    if (storyImage.file) fd.append('storyImage', storyImage.file);
    else if (removeStoryImage) fd.append('removeStoryImage', 'true');

    try {
      await updatePage(fd).unwrap();
      setStoryImage({ file: null, url: '' });
      setRemoveStoryImage(false);
      showSuccess('About page saved — changes are live');
    } catch (err) {
      showError(err?.data?.message || 'Failed to save About page');
    }
  };

  // ── Owners ──
  const openOwner = (owner) => {
    setEditingOwner(owner || null);
    setOwnerForm(owner
      ? { ...emptyOwner, ...owner, imageFile: null, imageUrl: '', existingImage: owner.image || '', removeImage: false }
      : { ...emptyOwner, order: owners.length });
    setOwnerModal(true);
  };

  const saveOwner = async (e) => {
    e.preventDefault();
    setOwnerSaving(true);
    const fd = new FormData();
    ['name', 'role', 'bio', 'email', 'phone', 'instagram', 'linkedin', 'order', 'isActive'].forEach((k) => fd.append(k, ownerForm[k] ?? ''));
    if (ownerForm.imageFile) fd.append('image', ownerForm.imageFile);
    else if (ownerForm.removeImage) fd.append('removeImage', 'true');

    try {
      if (editingOwner) {
        await updateOwner({ id: editingOwner._id, formData: fd }).unwrap();
        showSuccess('Owner updated');
      } else {
        await addOwner(fd).unwrap();
        showSuccess('Owner added');
      }
      setOwnerModal(false);
    } catch (err) {
      showError(err?.data?.message || 'Failed to save owner');
    } finally {
      setOwnerSaving(false);
    }
  };

  const confirmDeleteOwner = async () => {
    try {
      await deleteOwner(deleteTarget._id).unwrap();
      showSuccess('Owner deleted');
    } catch (err) {
      showError(err?.data?.message || 'Failed to delete owner');
    } finally {
      setDeleteTarget(null);
    }
  };

  const ownerPreview = ownerForm.imageUrl || (!ownerForm.removeImage && ownerForm.existingImage) || '';

  return (
    <div className="about-admin">
      <div className="about-admin__header">
        <div>
          <h1>About Page</h1>
          <p className="about-admin__subtitle">Everything on the public About Us page comes from here. The developer credit is fixed.</p>
        </div>
        <div className="about-admin__header-actions">
          <a className="admin-btn admin-btn--secondary" href="/about" target="_blank" rel="noopener noreferrer"><FiExternalLink /> View Page</a>
          <button className="admin-btn admin-btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? <><FiLoader className="spin" /> Saving...</> : <><FiSave /> Save Changes</>}
          </button>
        </div>
      </div>

      <div className="about-admin__grid">
        <Card icon={<FiInfo />} title="Header" desc="Top of the page. The title is the page's H1 heading for Google.">
          <div className="admin-form-grid">
            <Field label="Small label above title" value={form.hero.eyebrow} onChange={set('hero', 'eyebrow')} placeholder="About Us" />
            <Field label="Business started in (year)" type="number" min="1900" max="2100" value={form.foundedYear} onChange={(v) => setForm((p) => ({ ...p, foundedYear: v }))} />
          </div>
          <Field label="Page title (H1) *" value={form.hero.title} onChange={set('hero', 'title')} required />
          <Field label="Intro text" type="textarea" max={400} value={form.hero.subtitle} onChange={set('hero', 'subtitle')} />
        </Card>

        <Card icon={<FiBookOpen />} title="Our Story" desc="Leave a blank line between paragraphs.">
          <Field label="Heading" value={form.story.heading} onChange={set('story', 'heading')} placeholder="Our Story" />
          <Field label="Story" type="textarea" rows={7} max={5000} value={form.story.content} onChange={set('story', 'content')} />
          <div className="admin-field">
            <label>Image (optional)</label>
            {storyPreview ? (
              <div className="about-admin__img-preview">
                <img src={storyPreview} alt="Story preview" />
                <button type="button" className="about-admin__link-btn" onClick={() => { setStoryImage({ file: null, url: '' }); setRemoveStoryImage(true); }}>Remove image</button>
              </div>
            ) : null}
            <input type="file" accept="image/*" onChange={(e) => { setStoryImage(pickImage(e)); setRemoveStoryImage(false); }} />
            <small className="admin-field__hint">Image is uploaded when you click Save Changes.</small>
          </div>
          <Field label="Image description (alt text for Google)" value={form.story.imageAlt} onChange={set('story', 'imageAlt')} />
        </Card>

        <Card icon={<FiUsers />} title="Owners" full desc="Owners are saved instantly (no need to click Save Changes). Inactive owners are hidden from the site.">
          <div className="admin-form-grid">
            <Field label="Section heading" value={form.ownersSection.heading} onChange={set('ownersSection', 'heading')} placeholder="Meet the Owner" />
            <Field label="Section subtitle" value={form.ownersSection.subtitle} onChange={set('ownersSection', 'subtitle')} />
          </div>
          {ownersLoading && owners.length === 0 ? (
            <div className="admin-loading">Loading owners...</div>
          ) : (
            <div className="owner-admin-grid">
              {owners.map((o) => (
                <div className={`owner-admin-card${o.isActive ? '' : ' owner-admin-card--inactive'}`} key={o._id}>
                  <div className="owner-admin-card__photo">
                    {o.image ? <img src={o.image} alt={o.name} /> : <span>{o.name?.[0]?.toUpperCase()}</span>}
                  </div>
                  <div className="owner-admin-card__info">
                    <strong>{o.name}</strong>
                    <span>{o.role}</span>
                    {!o.isActive && <em>Hidden</em>}
                  </div>
                  <div className="admin-actions">
                    <button type="button" className="admin-action-btn admin-action-btn--edit" onClick={() => openOwner(o)} title="Edit owner"><FiEdit2 /></button>
                    <button type="button" className="admin-action-btn admin-action-btn--delete" onClick={() => setDeleteTarget(o)} title="Delete owner"><FiTrash2 /></button>
                  </div>
                </div>
              ))}
              <button type="button" className="owner-admin-add" onClick={() => openOwner(null)}><FiPlus /> Add Owner</button>
            </div>
          )}
        </Card>

        <Card icon={<FiBarChart2 />} title="Numbers (Happy Customers etc.)" desc="Shown as a highlighted row of counts.">
          <RepeatList name="stats" items={form.stats} onChange={setList('stats')} addLabel="Add Number" />
        </Card>

        <Card icon={<FiFlag />} title="Our Journey" desc="Milestones shown in order.">
          <RepeatList name="milestones" items={form.milestones} onChange={setList('milestones')} addLabel="Add Milestone" />
        </Card>

        <Card icon={<FiHeart />} title="What We Stand For">
          <RepeatList name="values" items={form.values} onChange={setList('values')} addLabel="Add Value" />
        </Card>

        <Card icon={<FiMousePointer />} title="Bottom Call-to-Action" desc="Leave heading empty to hide this section.">
          <Field label="Heading" value={form.cta.heading} onChange={set('cta', 'heading')} />
          <Field label="Text" value={form.cta.text} onChange={set('cta', 'text')} />
          <div className="admin-form-grid">
            <Field label="Button text" value={form.cta.buttonText} onChange={set('cta', 'buttonText')} />
            <Field label="Button link" value={form.cta.buttonUrl} onChange={set('cta', 'buttonUrl')} placeholder="/shop" />
          </div>
        </Card>

        <Card icon={<FiSearch />} title="Google / SEO" full desc="What Google shows in search results for this page. Keep the title under 60 and description under 160 characters.">
          <Field label="SEO title" max={60} value={form.seo.title} onChange={set('seo', 'title')} />
          <Field label="SEO description" type="textarea" rows={2} max={160} value={form.seo.description} onChange={set('seo', 'description')} />
          <Field label="Keywords (comma separated)" value={form.seo.keywords} onChange={set('seo', 'keywords')} />
          <div className="about-admin__serp" aria-label="Google preview">
            <span className="about-admin__serp-url">kidroo.in › about</span>
            <span className="about-admin__serp-title">{form.seo.title || form.hero.title}</span>
            <span className="about-admin__serp-desc">{form.seo.description || form.hero.subtitle}</span>
          </div>
        </Card>
      </div>

      {/* ── Owner modal ── */}
      {ownerModal && (
        <div className="admin-modal-overlay" onClick={() => setOwnerModal(false)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal__header">
              <h2>{editingOwner ? 'Edit Owner' : 'Add Owner'}</h2>
              <button type="button" onClick={() => setOwnerModal(false)}><FiX /></button>
            </div>
            <form className="admin-modal__form" onSubmit={saveOwner}>
              <div className="admin-form-grid">
                <div className="admin-field admin-field--full">
                  <label>Photo</label>
                  <div className="owner-photo-field">
                    <div className="owner-admin-card__photo owner-admin-card__photo--lg">
                      {ownerPreview ? <img src={ownerPreview} alt="Preview" /> : <FiImage />}
                    </div>
                    <div>
                      <input type="file" accept="image/*" onChange={(e) => { const { file, url } = pickImage(e); setOwnerForm((p) => ({ ...p, imageFile: file, imageUrl: url, removeImage: false })); }} />
                      {ownerPreview && (
                        <button type="button" className="about-admin__link-btn" onClick={() => setOwnerForm((p) => ({ ...p, imageFile: null, imageUrl: '', removeImage: true }))}>Remove photo</button>
                      )}
                      <small className="admin-field__hint">Square photo works best.</small>
                    </div>
                  </div>
                </div>
                <div className="admin-field">
                  <label>Name *</label>
                  <input type="text" value={ownerForm.name} onChange={(e) => setOwnerForm((p) => ({ ...p, name: e.target.value }))} required maxLength={80} />
                </div>
                <div className="admin-field">
                  <label>Role / Designation</label>
                  <input type="text" value={ownerForm.role} onChange={(e) => setOwnerForm((p) => ({ ...p, role: e.target.value }))} placeholder="Founder & Owner" />
                </div>
                <div className="admin-field admin-field--full">
                  <label>Description</label>
                  <textarea rows={4} value={ownerForm.bio} onChange={(e) => setOwnerForm((p) => ({ ...p, bio: e.target.value }))} maxLength={1500} />
                </div>
                <div className="admin-field">
                  <label>Instagram username</label>
                  <input type="text" value={ownerForm.instagram} onChange={(e) => setOwnerForm((p) => ({ ...p, instagram: e.target.value }))} placeholder="username (without @)" />
                </div>
                <div className="admin-field">
                  <label>LinkedIn URL</label>
                  <input type="url" value={ownerForm.linkedin} onChange={(e) => setOwnerForm((p) => ({ ...p, linkedin: e.target.value }))} placeholder="https://linkedin.com/in/..." />
                </div>
                <div className="admin-field">
                  <label>Email (shown publicly)</label>
                  <input type="email" value={ownerForm.email} onChange={(e) => setOwnerForm((p) => ({ ...p, email: e.target.value }))} />
                </div>
                <div className="admin-field">
                  <label>Phone (shown publicly)</label>
                  <input type="tel" value={ownerForm.phone} onChange={(e) => setOwnerForm((p) => ({ ...p, phone: e.target.value }))} />
                </div>
                <div className="admin-field">
                  <label>Display order</label>
                  <input type="number" min="0" value={ownerForm.order} onChange={(e) => setOwnerForm((p) => ({ ...p, order: e.target.value }))} />
                </div>
                <div className="admin-field">
                  <label>Visible on site</label>
                  <label className="admin-checkbox">
                    <input type="checkbox" checked={ownerForm.isActive} onChange={(e) => setOwnerForm((p) => ({ ...p, isActive: e.target.checked }))} />
                    {ownerForm.isActive ? 'Visible' : 'Hidden'}
                  </label>
                </div>
              </div>
              <div className="admin-modal__actions">
                <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setOwnerModal(false)}>Cancel</button>
                <button type="submit" className="admin-btn admin-btn--primary" disabled={ownerSaving}>{ownerSaving ? 'Saving...' : (editingOwner ? 'Update' : 'Add Owner')}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteOwner}
        itemName={deleteTarget?.name}
        title="Delete Owner?"
      />
    </div>
  );
};

export default AdminAboutPage;
