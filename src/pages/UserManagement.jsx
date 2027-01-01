import React, { useState, useEffect } from 'react';
import { Users, UserCheck, ShieldAlert, Edit2, X, Save, AlertTriangle, Send, Loader2, Trash2, Plus, ArrowUp, ArrowDown } from 'lucide-react';
import { getUserRole, getUserId } from '../utils/auth';

export default function UserManagement() {
  const userRole = getUserRole();
  const currentUserId = getUserId();
  const [users, setUsers] = useState([]);
  const [availablePlans, setAvailablePlans] = useState([]);
  const [metrics, setMetrics] = useState({ total: 0, activePlans: 0, admins: 0 });
  const [editingUserId, setEditingUserId] = useState(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editData, setEditData] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [token] = useState(localStorage.getItem('token'));
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [bulkLoading, setBulkLoading] = useState(false);
  
  const handleInvite = async (e) => {
    e.preventDefault();
    if (!inviteEmail) return;
    setInviteLoading(true);
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api') + '/admin/cms-users/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-auth-token': token },
        body: JSON.stringify({ email: inviteEmail })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to send invite');
      alert('Invitation sent successfully!');
      setInviteEmail('');
      fetchUsers();
    } catch (err) {
      alert(err.message);
    } finally {
      setInviteLoading(false);
    }
  };

  const handleDeleteCmsUser = async (id) => {
    if (window.confirm('Are you sure you want to remove this CMS user?')) {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/admin/cms-users/${id}`, {
          method: 'DELETE',
          headers: { 'x-auth-token': token }
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.msg || 'Failed to delete CMS user');
        }
        alert('CMS user removed successfully');
        fetchUsers();
      } catch (err) {
        console.error(err);
        alert(err.message);
      }
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api') + '/plans');
      if (res.ok) {
        const data = await res.json();
        setAvailablePlans(data);
      }
    } catch (err) {
      console.error('Error fetching plans:', err);
    }
  };

  const handleDeleteUser = async (id) => {
    if (window.confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
      try {
        const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/users/${id}`, {
          method: 'DELETE',
          headers: { 'x-auth-token': token }
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.msg || 'Failed to delete user');
        }
        alert('User deleted successfully');
        fetchUsers();
      } catch (err) {
        console.error(err);
        alert(err.message);
      }
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch((import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api') + '/users', {
        headers: { 'x-auth-token': token }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}: Failed to fetch users.`);
      }
      const data = await res.json();
      if (Array.isArray(data)) {
        setUsers(data);
        calculateMetrics(data);
      } else {
        throw new Error("Invalid response format.");
      }
    } catch (err) {
      console.error(err);
      setError(err.message || 'Network error occurred while loading users.');
    } finally {
      setLoading(false);
    }
  };

  const isCommunitySubActive = (sub) => {
    if (!sub || !sub.tier || sub.tier === 'free') return false;
    return !sub.expiryDate || new Date(sub.expiryDate) > new Date();
  };

  const formatCommunityPlanLabel = (tier) => {
    const labels = {
      enthusiast: 'Space Enthusiast (Community)',
      professional: 'Space Professional (Community)',
      entrepreneur: 'Space Entrepreneur (Community)',
      basic: 'Space Enthusiast (Community)',
      plus: 'Space Professional (Community)',
      pro: 'Space Entrepreneur (Community)'
    };
    return labels[tier] || `Community (${tier})`;
  };

  const calculateMetrics = (data) => {
    const now = new Date();
    const total = data.length;
    const activePlans = data.filter(u => {
      const hasWeb = (u.activePlans || []).some(p => !p.expiryDate || new Date(p.expiryDate) > now);
      return hasWeb || isCommunitySubActive(u.communitySubscription);
    }).length;
    const admins = data.filter(u => u.role === 'admin' || u.role === 'superAdmin').length;
    setMetrics({ total, activePlans, admins });
  };

  const handleMove = async (index, direction) => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= users.length) return;

    const newUsers = [...users];
    const temp = newUsers[index];
    newUsers[index] = newUsers[targetIndex];
    newUsers[targetIndex] = temp;

    newUsers.forEach((item, idx) => { item.order = idx; });
    setUsers(newUsers);

    try {
      const orderedIds = newUsers.map(u => u._id);
      await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/users/reorder`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify({ orderedIds })
      });
    } catch (err) {
      console.error('Failed to save user reorder:', err);
      fetchUsers();
    }
  };

  const handleEditClick = (user) => {
    setEditingUserId(user._id);
    setEditData({
      username: user.username,
      email: user.email,
      mobile: user.mobile || '',
      role: user.role,
      activePlans: [...(user.activePlans || [])],
      communitySubscription: user.communitySubscription
        ? { ...user.communitySubscription }
        : { tier: 'free', expiryDate: null, unlockedMembers: [] }
    });
    setShowEditModal(true);
  };

  const handleToggleUserPublish = async (user) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/users/${user._id}/toggle-publish`, {
        method: 'PUT',
        headers: { 'x-auth-token': token }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to update status');
      setUsers(prev => prev.map(u => u._id === user._id ? { ...u, isPublished: data.isPublished } : u));
    } catch (err) {
      alert(err.message || 'Failed to toggle user status');
    }
  };

  const selectableUsers = users.filter((u) => u._id !== currentUserId);
  const allSelected = selectableUsers.length > 0 && selectableUsers.every((u) => selectedUserIds.includes(u._id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedUserIds([]);
    } else {
      setSelectedUserIds(selectableUsers.map((u) => u._id));
    }
  };

  const toggleSelectUser = (userId) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleBulkAction = async (action) => {
    if (selectedUserIds.length === 0) return;
    if (action === 'delete') {
      const confirmed = window.confirm(`Are you sure you want to permanently delete ${selectedUserIds.length} selected user(s)? This cannot be undone.`);
      if (!confirmed) return;
    } else {
      const label = action === 'enable' ? 'enable' : 'disable';
      const confirmed = window.confirm(`Are you sure you want to ${label} ${selectedUserIds.length} selected user(s)?`);
      if (!confirmed) return;
    }

    setBulkLoading(true);
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/users/bulk-action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify({ userIds: selectedUserIds, action })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || `Failed to ${action} selected users`);
      alert(data.msg || 'Bulk action completed.');
      setSelectedUserIds([]);
      fetchUsers();
    } catch (err) {
      alert(err.message || 'Bulk action failed');
    } finally {
      setBulkLoading(false);
    }
  };

  const handleSave = async (id) => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL || 'https://api.interplanetary.tv/api'}/users/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'x-auth-token': token
        },
        body: JSON.stringify(editData)
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.msg || `HTTP ${res.status}: Failed to update user.`);
      }
      setEditingUserId(null);
      setShowEditModal(false);
      fetchUsers();
    } catch (err) {
      console.error(err);
      alert(err.message || 'Failed to update user.');
    }
  };

  return (
    <div className="page-container">
      <h1 className="page-title">User Management</h1>
      
      {error && (
        <div className="error-banner">
          <AlertTriangle size={20} />
          <span>{error}</span>
          <button onClick={() => fetchUsers()} className="btn btn-secondary" style={{ padding: '4px 12px', height: 'auto', fontSize: '0.8rem' }}>Retry</button>
        </div>
      )}

      {/* Metrics */}
      <div className="metrics-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '30px' }}>
        <div className="glass metric-card" style={{ padding: '20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '15px' }}>
          <Users size={32} className="gradient-text" />
          <div>
            <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>Total Users</h3>
            {loading ? (
              <div className="skeleton" style={{ height: '30px', width: '60px', marginTop: '4px' }}></div>
            ) : (
              <p style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{metrics.total}</p>
            )}
          </div>
        </div>
        <div className="glass metric-card" style={{ padding: '20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '15px' }}>
          <UserCheck size={32} className="gradient-text" />
          <div>
            <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>Active Subscribers</h3>
            {loading ? (
              <div className="skeleton" style={{ height: '30px', width: '60px', marginTop: '4px' }}></div>
            ) : (
              <p style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{metrics.activePlans}</p>
            )}
          </div>
        </div>
        <div className="glass metric-card" style={{ padding: '20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '15px' }}>
          <ShieldAlert size={32} className="gradient-text" />
          <div>
            <h3 style={{ fontSize: '1rem', color: 'var(--text-secondary)' }}>Admins</h3>
            {loading ? (
              <div className="skeleton" style={{ height: '30px', width: '60px', marginTop: '4px' }}></div>
            ) : (
              <p style={{ fontSize: '1.8rem', fontWeight: 'bold' }}>{metrics.admins}</p>
            )}
          </div>
        </div>
        {userRole === 'superAdmin' && (
        <div className="glass metric-card" style={{ padding: '20px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '15px', cursor: 'pointer', border: '1px solid var(--accent-primary)' }} onClick={() => setShowInviteModal(true)}>
          <ShieldAlert size={32} className="gradient-text" />
          <div>
            <h3 style={{ fontSize: '1rem', color: 'var(--accent-primary)' }}>CMS Users</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Manage / Invite</p>
          </div>
        </div>
        )}
      </div>

      {/* Bulk Actions Bar */}
      {selectedUserIds.length > 0 && (
        <div
          className="glass"
          style={{
            padding: '12px 18px',
            borderRadius: '12px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            border: '1px solid rgba(0, 242, 254, 0.35)'
          }}
        >
          <span style={{ fontWeight: 700, color: '#00f2fe', fontSize: '0.92rem' }}>
            {selectedUserIds.length} user(s) selected
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={bulkLoading}
              onClick={() => handleBulkAction('enable')}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(56, 239, 125, 0.45)',
                background: 'rgba(56, 239, 125, 0.16)',
                color: '#38ef7d',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              Enable Selected
            </button>
            <button
              type="button"
              disabled={bulkLoading}
              onClick={() => handleBulkAction('disable')}
              style={{
                padding: '7px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(251, 191, 36, 0.45)',
                background: 'rgba(251, 191, 36, 0.16)',
                color: '#fbbf24',
                fontWeight: 700,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              Disable Selected
            </button>
            {userRole === 'superAdmin' && (
              <button
                type="button"
                disabled={bulkLoading}
                onClick={() => handleBulkAction('delete')}
                style={{
                  padding: '7px 14px',
                  borderRadius: '8px',
                  border: '1px solid rgba(255, 77, 77, 0.5)',
                  background: 'rgba(255, 77, 77, 0.18)',
                  color: '#ff6b6b',
                  fontWeight: 700,
                  fontSize: '0.84rem',
                  cursor: 'pointer'
                }}
              >
                Delete Selected
              </button>
            )}
            <button
              type="button"
              disabled={bulkLoading}
              onClick={() => setSelectedUserIds([])}
              style={{
                padding: '7px 12px',
                borderRadius: '8px',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                background: 'transparent',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.84rem',
                cursor: 'pointer'
              }}
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Users Table */}
      <div className="glass table-container" style={{ padding: '20px', borderRadius: '12px', overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-color)', color: 'var(--text-secondary)' }}>
              <th style={{ padding: '12px', width: '40px' }}>
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  title="Select all users"
                  style={{ width: '16px', height: '16px', cursor: 'pointer' }}
                />
              </th>
              <th style={{ padding: '12px', width: '70px' }}>Slide</th>
              <th style={{ padding: '12px' }}>User ID</th>
              <th style={{ padding: '12px' }}>Username</th>
              <th style={{ padding: '12px' }}>Email</th>
              <th style={{ padding: '12px' }}>Mobile</th>
              <th style={{ padding: '12px' }}>Created At</th>
              <th style={{ padding: '12px' }}>Role</th>
              <th style={{ padding: '12px' }}>Active Plans</th>
              <th style={{ padding: '12px' }}>Status</th>
              {userRole === 'superAdmin' && <th style={{ padding: '12px' }}>Actions</th>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [...Array(5)].map((_, idx) => (
                <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '18px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '45px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '80px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '120px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '180px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '100px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '120px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '60px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '80px' }}></div></td>
                  <td style={{ padding: '12px' }}><div className="skeleton skeleton-row" style={{ width: '40px' }}></div></td>
                </tr>
              ))
            ) : (
              users.map((user, index) => (
                <tr key={user._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '12px' }}>
                    <input
                      type="checkbox"
                      disabled={user._id === currentUserId}
                      checked={selectedUserIds.includes(user._id)}
                      onChange={() => toggleSelectUser(user._id)}
                      title={user._id === currentUserId ? 'Cannot bulk-modify your own account' : 'Select user'}
                      style={{
                        width: '16px',
                        height: '16px',
                        cursor: user._id === currentUserId ? 'not-allowed' : 'pointer',
                        opacity: user._id === currentUserId ? 0.35 : 1
                      }}
                    />
                  </td>
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <button 
                        className="icon-btn" 
                        disabled={index === 0} 
                        onClick={() => handleMove(index, 'up')} 
                        title="Slide Up"
                        style={{ opacity: index === 0 ? 0.25 : 1, cursor: index === 0 ? 'not-allowed' : 'pointer', padding: '4px' }}
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button 
                        className="icon-btn" 
                        disabled={index === users.length - 1} 
                        onClick={() => handleMove(index, 'down')} 
                        title="Slide Down"
                        style={{ opacity: index === users.length - 1 ? 0.25 : 1, cursor: index === users.length - 1 ? 'not-allowed' : 'pointer', padding: '4px' }}
                      >
                        <ArrowDown size={16} />
                      </button>
                    </div>
                  </td>
                  <td style={{ padding: '12px', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{user._id}</td>
                  <td style={{ padding: '12px' }}>{user.username}</td>
                  <td style={{ padding: '12px' }}>{user.email}</td>
                  <td style={{ padding: '12px' }}>{user.mobile || '-'}</td>
                  <td style={{ padding: '12px', fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                    {user.createdAt ? new Date(user.createdAt).toLocaleString() : '-'}
                  </td>
                  <td style={{ padding: '12px' }}><span className="badge">{user.role}</span></td>
                  <td style={{ padding: '12px' }}>
                    {(() => {
                      const now = new Date();
                      const activeWebPlans = (user.activePlans || []).filter(p => !p.expiryDate || new Date(p.expiryDate) > now);
                      const hasComm = isCommunitySubActive(user.communitySubscription);
                      if (activeWebPlans.length === 0 && !hasComm) return '-';
                      return (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {activeWebPlans.map((p, i) => (
                            <span key={`web-${i}`} className="badge">{p.planName}</span>
                          ))}
                          {hasComm && (
                            <span
                              className="badge"
                              style={{ background: 'rgba(0, 242, 254, 0.15)', color: '#00f2fe', border: '1px solid rgba(0, 242, 254, 0.35)' }}
                            >
                              {formatCommunityPlanLabel(user.communitySubscription.tier)}
                            </span>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td style={{ padding: '12px' }}>
                    {(() => {
                      const enabled = user.isPublished !== false;
                      return (
                        <button
                          type="button"
                          disabled={user._id === currentUserId}
                          onClick={() => handleToggleUserPublish(user)}
                          title={user._id === currentUserId ? 'Cannot disable your own account' : (enabled ? 'Click to Disable & Block User' : 'Click to Enable & Publish User')}
                          style={{
                            padding: '5px 12px',
                            borderRadius: '20px',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            border: enabled ? '1px solid rgba(56, 239, 125, 0.45)' : '1px solid rgba(255, 77, 77, 0.45)',
                            background: enabled ? 'rgba(56, 239, 125, 0.14)' : 'rgba(255, 77, 77, 0.16)',
                            color: enabled ? '#38ef7d' : '#ff6b6b',
                            cursor: user._id === currentUserId ? 'not-allowed' : 'pointer'
                          }}
                        >
                          {enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      );
                    })()}
                  </td>
                  {userRole === 'superAdmin' && (
                  <td style={{ padding: '12px' }}>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button className="icon-btn" onClick={() => handleEditClick(user)}><Edit2 size={18} /></button>
                      {user._id !== currentUserId && (
                        <button className="icon-btn delete" onClick={() => handleDeleteUser(user._id)}><Trash2 size={18} /></button>
                      )}
                    </div>
                  </td>
                  )}
                </tr>
              ))
            )}
            {!loading && users.length === 0 && (
              <tr>
                <td colSpan="7" style={{ padding: '0' }}>
                  <div className="empty-state">
                    <Users size={48} className="empty-state-icon" />
                    <p style={{ fontWeight: '500', fontSize: '1.1rem', marginBottom: '8px' }}>No Users Found</p>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>There are no registered users in the database currently.</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showInviteModal && (
        <div className="modal-overlay" onClick={() => setShowInviteModal(false)}>
          <div className="modal-content glass animate-scale-in" onClick={e => e.stopPropagation()} style={{ width: '600px', maxWidth: '90vw' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2>Manage CMS Users</h2>
              <button onClick={() => setShowInviteModal(false)} className="icon-btn"><X size={24} /></button>
            </div>
            
            <div style={{ marginBottom: '30px', padding: '20px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
              <h3 style={{ marginBottom: '10px', fontSize: '1.1rem' }}>Invite New Admin</h3>
              <form onSubmit={handleInvite} style={{ display: 'flex', gap: '10px' }}>
                <input 
                  type="email" 
                  className="form-control" 
                  placeholder="admin@example.com" 
                  value={inviteEmail} 
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required 
                  style={{ flex: 1 }}
                />
                <button type="submit" className="btn btn-primary" disabled={inviteLoading} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {inviteLoading ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
                  Send Invite
                </button>
              </form>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '8px' }}>They will receive a temporary password valid for 24 hours.</p>
            </div>

            <h3 style={{ marginBottom: '10px', fontSize: '1.1rem' }}>Current CMS Users</h3>
            <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '10px' }}>Email</th>
                    <th style={{ padding: '10px' }}>Role</th>
                    <th style={{ padding: '10px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.filter(u => ['admin', 'superAdmin'].includes(u.role)).map(u => (
                    <tr key={u._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '10px' }}>
                        {u.mustChangePassword && <span style={{ fontSize: '0.7rem', backgroundColor: '#f39c12', color: '#fff', padding: '2px 6px', borderRadius: '4px', marginRight: '8px', fontWeight: 'bold' }}>Pending</span>}
                        {u.email}
                      </td>
                      <td style={{ padding: '10px' }}><span className="badge">{u.role}</span></td>
                      <td style={{ padding: '10px' }}>
                        {u._id !== currentUserId && (
                          <button className="icon-btn delete" onClick={() => handleDeleteCmsUser(u._id)}>
                            <Trash2 size={18} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && editingUserId && (
        <div className="modal-overlay" onClick={() => { setShowEditModal(false); setEditingUserId(null); }}>
          <div className="modal-content glass animate-scale-in" onClick={e => e.stopPropagation()} style={{ width: '600px', maxWidth: '90vw' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h2>Edit User</h2>
              <button onClick={() => { setShowEditModal(false); setEditingUserId(null); }} className="icon-btn"><X size={24} /></button>
            </div>
            
            <form onSubmit={(e) => { e.preventDefault(); handleSave(editingUserId); }} style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Username</label>
                  <input className="form-control" value={editData.username} onChange={e => setEditData({...editData, username: e.target.value})} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Email</label>
                  <input type="email" className="form-control" value={editData.email} onChange={e => setEditData({...editData, email: e.target.value})} required />
                </div>
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Mobile</label>
                  <input className="form-control" value={editData.mobile} onChange={e => setEditData({...editData, mobile: e.target.value})} />
                </div>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Role</label>
                  <select className="form-control" value={editData.role} onChange={e => setEditData({...editData, role: e.target.value})} disabled={users.find(u => u._id === editingUserId)?.role === 'superAdmin'}>
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                    {users.find(u => u._id === editingUserId)?.role === 'superAdmin' && <option value="superAdmin">Super Admin</option>}
                  </select>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', marginBottom: '5px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Active Plans (ITV & Community)</label>
                <div style={{ background: 'rgba(0,0,0,0.2)', padding: '15px', borderRadius: '8px' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '15px' }}>
                    {editData.activePlans.length === 0 && !isCommunitySubActive(editData.communitySubscription) && (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No active plans.</span>
                    )}
                    {editData.activePlans.map((p, i) => (
                      <span key={`edit-web-${i}`} className="badge" style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '6px 10px', fontSize: '0.9rem' }}>
                        {p.planName}
                        <X size={14} style={{ cursor: 'pointer', opacity: 0.7 }} onClick={() => {
                          const newPlans = [...editData.activePlans];
                          newPlans.splice(i, 1);
                          setEditData({...editData, activePlans: newPlans});
                        }}/>
                      </span>
                    ))}
                    {isCommunitySubActive(editData.communitySubscription) && (
                      <span
                        className="badge"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '6px',
                          padding: '6px 10px',
                          fontSize: '0.9rem',
                          background: 'rgba(0, 242, 254, 0.15)',
                          color: '#00f2fe',
                          border: '1px solid rgba(0, 242, 254, 0.35)'
                        }}
                      >
                        {formatCommunityPlanLabel(editData.communitySubscription.tier)}
                        <X size={14} style={{ cursor: 'pointer', opacity: 0.85 }} onClick={() => {
                          setEditData(prev => ({
                            ...prev,
                            communitySubscription: {
                              tier: 'free',
                              expiryDate: null,
                              unlockedMembers: prev.communitySubscription?.unlockedMembers || []
                            }
                          }));
                        }}/>
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: '10px' }}>
                    <select id="modal-plan-select" className="form-control" style={{ flex: 1 }}>
                      <option value="">Select Plan to Add...</option>
                      {availablePlans.map(plan => (
                        <option key={plan._id} value={plan._id}>{plan.name}</option>
                      ))}
                    </select>
                    <button type="button" className="btn btn-secondary" style={{ display: 'flex', alignItems: 'center', gap: '5px' }} onClick={(e) => {
                      e.preventDefault();
                      const selectEl = document.getElementById('modal-plan-select');
                      const selectedPlanId = selectEl.value;
                      if (selectedPlanId) {
                        const planDetails = availablePlans.find(p => p._id === selectedPlanId);
                        if (planDetails) {
                          const days = planDetails.billingCycle === 'Yearly' ? 365 : 30;
                          const expiryDate = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
                          const isComm = planDetails.type === 'community' || (planDetails.name || '').toLowerCase().includes('space');
                          if (isComm) {
                            const lname = (planDetails.name || '').toLowerCase();
                            const tier = lname.includes('entrepreneur')
                              ? 'entrepreneur'
                              : lname.includes('professional')
                              ? 'professional'
                              : 'enthusiast';
                            setEditData(prev => ({
                              ...prev,
                              communitySubscription: {
                                tier,
                                expiryDate,
                                unlockedMembers: prev.communitySubscription?.unlockedMembers || []
                              }
                            }));
                            selectEl.value = '';
                          } else if (!editData.activePlans.find(p => p.planId === planDetails._id)) {
                            setEditData(prev => ({
                              ...prev,
                              activePlans: [...prev.activePlans, { planId: planDetails._id, planName: planDetails.name, expiryDate }]
                            }));
                            selectEl.value = '';
                          }
                        }
                      }
                    }}>
                      <Plus size={18} /> Add
                    </button>
                  </div>
                </div>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setShowEditModal(false); setEditingUserId(null); }}>Cancel</button>
                <button type="submit" className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Save size={18} /> Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

