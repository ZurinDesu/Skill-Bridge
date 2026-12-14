import { useEffect, useState } from 'react';
import {
  Users,
  Shield,
  Edit3,
  X,
  Save,
  Trash2,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { useAuth } from '../context/AuthContext';
import { AdminSidebar } from '../components/AdminSidebar';
import { Avatar } from '../components/Avatar';

interface AdminUser {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  avatar_url: string | null;
  created_at: string;
  bio: string | null;
  education: string | null;
  course: string | null;
  year_level: string | null;
  experience: string | null;
  availability: string | null;
  contact_number: string | null;
  contact_email: string | null;
  is_deleted: boolean;
  deleted_at: string | null;
}

type FilterTab = 'active' | 'deleted' | 'all';
type RoleFilter = 'all' | 'student' | 'employer';

export function AdminUsers() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<FilterTab>('active');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');

  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, email, full_name, role, avatar_url, created_at, bio, education, course, year_level, experience, availability, contact_number, contact_email, is_deleted, deleted_at'
        )
        .order('created_at', { ascending: false });

      if (error) throw error;
      setUsers((data as any) || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const toggleRole = async (userId: string, currentRole: string) => {
    if (userId === currentUser?.id) {
      alert("You can't change your own role!");
      return;
    }
    const newRole = currentRole === 'admin' ? 'student' : 'admin';
    if (!confirm(`Change this user's role to "${newRole}"?`)) return;

    const { error } = await supabase
      .from('profiles')
      .update({ role: newRole })
      .eq('id', userId);

    if (error) {
      alert(error.message);
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );
  };

  const openEdit = (user: AdminUser) => {
    setEditingUser({ ...user });
    setMessage('');
  };

  const closeEdit = () => {
    setEditingUser(null);
    setMessage('');
  };

  const handleEditChange = (field: keyof AdminUser, value: string) => {
    if (!editingUser) return;
    setEditingUser({ ...editingUser, [field]: value });
  };

  const saveEdit = async () => {
    if (!editingUser) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: editingUser.full_name,
          bio: editingUser.bio,
          education: editingUser.education,
          course: editingUser.course,
          year_level: editingUser.year_level,
          experience: editingUser.experience,
          availability: editingUser.availability,
          contact_number: editingUser.contact_number,
          contact_email: editingUser.contact_email,
        })
        .eq('id', editingUser.id);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) => (u.id === editingUser.id ? { ...u, ...editingUser } : u))
      );
      setMessage('Profile updated successfully!');
      setTimeout(() => {
        closeEdit();
      }, 1200);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          is_deleted: true,
          deleted_at: new Date().toISOString(),
        })
        .eq('id', deleteTarget.id);

      if (error) throw error;

      setUsers((prev) =>
        prev.map((u) =>
          u.id === deleteTarget.id
            ? { ...u, is_deleted: true, deleted_at: new Date().toISOString() }
            : u
        )
      );
      setDeleteTarget(null);
    } catch (err: any) {
      alert(err.message || 'Delete failed');
    } finally {
      setDeleting(false);
    }
  };

  const restoreUser = async (user: AdminUser) => {
    if (!confirm(`Restore ${user.full_name || user.email}?`)) return;
    const { error } = await supabase
      .from('profiles')
      .update({ is_deleted: false, deleted_at: null })
      .eq('id', user.id);

    if (error) {
      alert(error.message);
      return;
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id === user.id ? { ...u, is_deleted: false, deleted_at: null } : u
      )
    );
  };

  const filtered = users.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (tab === 'active' && u.is_deleted) return false;
    if (tab === 'deleted' && !u.is_deleted) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        (u.email || '').toLowerCase().includes(q) ||
        (u.full_name || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCount = users.filter((u) => !u.is_deleted).length;
  const deletedCount = users.filter((u) => u.is_deleted).length;

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-y-auto">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8 flex items-center gap-3">
            <Users className="text-purple-600" size={32} />
            <div>
              <h1 className="text-3xl font-bold text-slate-800">Manage Users</h1>
              <p className="text-slate-500 mt-1">
                View, edit, delete, and restore {activeCount} active user
                {activeCount !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          <div className="flex gap-2 mb-5 flex-wrap">
            <button
              onClick={() => setTab('active')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'active'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Active ({activeCount})
            </button>
            <button
              onClick={() => setTab('deleted')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'deleted'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              Deleted ({deletedCount})
            </button>
            <button
              onClick={() => setTab('all')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                tab === 'all'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              All ({users.length})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-medium text-slate-600">User type</span>
              {([
                ['all', 'All types'],
                ['student', 'Students'],
                ['employer', 'Employers'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setRoleFilter(value)}
                  aria-pressed={roleFilter === value}
                  className={`px-3 py-2 rounded-lg text-sm font-medium border transition ${
                    roleFilter === value
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="w-full sm:max-w-md sm:ml-auto">
              <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500 bg-white"
            />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
            </div>
          ) : (
            <div className="admin-users-table bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <table className="w-full">
                <thead className="bg-slate-50 border-b border-slate-200">
                  <tr className="text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    <th className="px-6 py-3">User</th>
                    <th className="px-6 py-3">Role</th>
                    <th className="px-6 py-3">Status</th>
                    <th className="px-6 py-3">Joined</th>
                    <th className="px-6 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((u) => (
                    <tr
                      key={u.id}
                      className={`hover:bg-slate-50 ${
                        u.is_deleted ? 'opacity-60' : ''
                      }`}
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <Avatar
                            url={u.avatar_url}
                            name={u.full_name || u.email}
                            size="sm"
                          />
                          <div>
                            <p className="text-sm font-medium text-slate-800">
                              {u.full_name || 'Unnamed'}
                              {u.id === currentUser?.id && (
                                <span className="ml-2 text-xs text-purple-600 font-semibold">
                                  (You)
                                </span>
                              )}
                            </p>
                            <p className="text-xs text-slate-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full ${
                            u.role === 'admin'
                              ? 'bg-purple-100 text-purple-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {u.role === 'admin' && <Shield size={12} />}
                          {u.role}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {u.is_deleted ? (
                          <span className="inline-flex items-center text-xs font-medium px-3 py-1 rounded-full bg-red-100 text-red-700">
                            Deleted
                          </span>
                        ) : (
                          <span className="inline-flex items-center text-xs font-medium px-3 py-1 rounded-full bg-green-100 text-green-700">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-500">
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {!u.is_deleted ? (
                            <>
                              <button
                                onClick={() => openEdit(u)}
                                className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 transition flex items-center gap-1"
                                title="Edit profile"
                              >
                                <Edit3 size={12} /> Edit
                              </button>
                              <button
                                onClick={() => toggleRole(u.id, u.role)}
                                disabled={u.id === currentUser?.id}
                                className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-purple-100 text-slate-700 hover:text-purple-700 transition disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                Make {u.role === 'admin' ? 'Student' : 'Admin'}
                              </button>
                              <button
                                onClick={() => setDeleteTarget(u)}
                                disabled={u.id === currentUser?.id}
                                className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
                                title="Delete user"
                              >
                                <Trash2 size={12} /> Delete
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => restoreUser(u)}
                              className="text-xs font-medium px-2.5 py-1.5 rounded-lg bg-green-50 hover:bg-green-100 text-green-700 transition flex items-center gap-1"
                              title="Restore user"
                            >
                              <RotateCcw size={12} /> Restore
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <p className="text-center text-slate-400 py-12">
                  {tab === 'deleted'
                    ? 'No deleted users.'
                    : 'No users match your search.'}
                </p>
              )}
            </div>
          )}
        </div>

        {editingUser && (
          <div className="admin-user-edit-overlay fixed inset-0 bg-slate-950/45 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
            <div className="admin-user-edit-modal bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[min(88dvh,820px)] flex flex-col overflow-hidden">
              <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-white shrink-0">
                <div className="flex items-center gap-3">
                  <Avatar
                    url={editingUser.avatar_url}
                    name={editingUser.full_name || editingUser.email}
                    size="md"
                  />
                  <div>
                    <h2 className="text-xl font-bold text-slate-800">Edit Profile</h2>
                    <p className="text-xs text-slate-500">{editingUser.email}</p>
                  </div>
                </div>
                <button
                  onClick={closeEdit}
                  className="p-2 rounded-lg hover:bg-slate-100 transition"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="p-6 space-y-4 overflow-y-auto min-h-0 flex-1">
                {message && (
                  <div className="p-3 rounded-xl bg-green-50 text-green-700 border border-green-200 text-sm">
                    {message}
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={editingUser.full_name || ''}
                      onChange={(e) => handleEditChange('full_name', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Contact Number
                    </label>
                    <input
                      type="tel"
                      value={editingUser.contact_number || ''}
                      onChange={(e) =>
                        handleEditChange('contact_number', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={editingUser.contact_email || ''}
                      onChange={(e) =>
                        handleEditChange('contact_email', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Course / Program
                    </label>
                    <input
                      type="text"
                      value={editingUser.course || ''}
                      onChange={(e) => handleEditChange('course', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Year Level
                    </label>
                    <select
                      value={editingUser.year_level || ''}
                      onChange={(e) =>
                        handleEditChange('year_level', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="">-- Select --</option>
                      <option value="1st Year">1st Year</option>
                      <option value="2nd Year">2nd Year</option>
                      <option value="3rd Year">3rd Year</option>
                      <option value="4th Year">4th Year</option>
                      <option value="5th Year">5th Year</option>
                      <option value="Graduate">Graduate</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      School / University
                    </label>
                    <input
                      type="text"
                      value={editingUser.education || ''}
                      onChange={(e) =>
                        handleEditChange('education', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Availability
                    </label>
                    <select
                      value={editingUser.availability || ''}
                      onChange={(e) =>
                        handleEditChange('availability', e.target.value)
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                    >
                      <option value="">-- Select --</option>
                      <option value="Full-time (40 hrs/week)">
                        Full-time (40 hrs/week)
                      </option>
                      <option value="Part-time (20 hrs/week)">
                        Part-time (20 hrs/week)
                      </option>
                      <option value="Weekends only">Weekends only</option>
                      <option value="Summer 2026">Summer 2026</option>
                      <option value="Immediately available">
                        Immediately available
                      </option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Experience
                  </label>
                  <textarea
                    rows={3}
                    value={editingUser.experience || ''}
                    onChange={(e) =>
                      handleEditChange('experience', e.target.value)
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Bio
                  </label>
                  <textarea
                    rows={3}
                    value={editingUser.bio || ''}
                    onChange={(e) => handleEditChange('bio', e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
                  />
                </div>

                <div className="flex gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={closeEdit}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={saveEdit}
                    disabled={saving}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-purple-600 text-white font-medium hover:bg-purple-700 disabled:opacity-50"
                  >
                    <Save size={16} />
                    {saving ? 'Saving...' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {deleteTarget && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
              <div className="p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="bg-red-100 p-2.5 rounded-xl">
                    <AlertTriangle className="text-red-600" size={22} />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-800">
                      Delete User?
                    </h2>
                    <p className="text-xs text-slate-500">
                      This action can be reversed later
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 mb-5">
                  <div className="flex items-center gap-3">
                    <Avatar
                      url={deleteTarget.avatar_url}
                      name={deleteTarget.full_name || deleteTarget.email}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-800 truncate">
                        {deleteTarget.full_name || 'Unnamed'}
                      </p>
                      <p className="text-xs text-slate-500 truncate">
                        {deleteTarget.email}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-slate-600 mb-5">
                  The user will be <strong>soft-deleted</strong> — they won't
                  appear in the active list or be able to log in, but their data
                  stays in the database. You can restore them anytime from the{' '}
                  <strong>Deleted</strong> tab.
                </p>

                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    disabled={deleting}
                    className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmDelete}
                    disabled={deleting}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    <Trash2 size={16} />
                    {deleting ? 'Deleting...' : 'Yes, Delete'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}