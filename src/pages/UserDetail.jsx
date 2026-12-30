import useAuthenticatedPhoto from '../hooks/useAuthenticatedPhoto'
import { useCurrentProfilePhoto } from '../components/Layout/ProfilePhotoContext'
import './UserDetail.css'
import rbacService from '../services/rbac.service'
import { radaiConfirm, radaiAlert } from '../services/radaiDialog'
/**
 * User Detail Page
 * Comprehensive user profile and activity view
 * Reusable pattern for detail pages across the system
 */

import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  UserIcon,
  EnvelopeIcon,
  PhoneIcon,
  BuildingOfficeIcon,
  BriefcaseIcon,
  CalendarIcon,
  ShieldCheckIcon,
  KeyIcon,
  ChartBarIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  ArrowLeftIcon,
  PencilIcon,
  TrashIcon,
  LockClosedIcon,
  UserPlusIcon
} from '@heroicons/react/24/outline'
import { API_BASE_URL } from '../config/api.config'

const normalizeUserProfile = (profile) => {
  const account = profile.user || {}
  const identity = profile.canonical_identity || {}
  return {
    ...profile,
    first_name: identity.first_name || account.first_name || '',
    last_name: identity.last_name || account.last_name || '',
    email: identity.email || account.email || '',
    is_active: account.is_active ?? false,
    is_staff: account.is_staff ?? false,
    is_superuser: account.is_superuser ?? false,
    department: identity.department || profile.department || '',
    job_title: identity.designation || profile.job_title || '',
    employee_number: identity.employee_number || profile.employee_id || '',
    login_account_id: identity.login_account_id || account.id,
    employee_uuid: identity.employee_uuid || profile.canonical_employee,
    access_profile_uuid: identity.access_profile_uuid || profile.id,
  }
}

/**
 * Reusable Detail Page Component
 * This pattern can be replicated for other entities
 */
const UserDetail = () => {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user: currentUser } = useSelector((state) => state.auth)

  const [userData, setUserData] = useState(null)
  const [userModules, setUserModules] = useState([])
  const [userRoles, setUserRoles] = useState([])
  const [userActivity, setUserActivity] = useState([])
  const [activityError, setActivityError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')
  const [photoFailed, setPhotoFailed] = useState(false)
  const sharedPhoto = useCurrentProfilePhoto()
  const isCurrentUser = userData && (String(userData.login_account_id) === String(sharedPhoto.userId) || (userData.email && userData.email === sharedPhoto.email))
  const managedPhoto = useAuthenticatedPhoto(userData && !isCurrentUser ? `/rbac/users/${id}/profile-photo/` : null, userData?.profile_photo)
  const profilePhoto = (isCurrentUser ? sharedPhoto.photo : managedPhoto) || userData?.profile_photo
  const [moduleSearch, setModuleSearch] = useState('')
  const [modulePage, setModulePage] = useState(1)
  useEffect(() => { setPhotoFailed(false) }, [id, profilePhoto])
  useEffect(() => { setModulePage(1); setModuleSearch('') }, [id])
  const matchingModules = userModules.filter(module => [module.name, module.code, module.description, typeof module === 'string' ? module : ''].some(value => String(value || '').toLowerCase().includes(moduleSearch.trim().toLowerCase())))
  const modulePages = Math.max(1, Math.ceil(matchingModules.length / 12))
  const currentModulePage = Math.min(modulePage, modulePages)
  const visibleModules = matchingModules.slice((currentModulePage - 1) * 12, currentModulePage * 12)

  useEffect(() => {
    fetchUserDetails()
  }, [id])

  const fetchUserDetails = async () => {
    try {
      setLoading(true)
      setError(null)
      const token = localStorage.getItem('radai_access_token') || localStorage.getItem('access')
      const headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json'
      }

      // Fetch user data
      const userResponse = await fetch(`${API_BASE_URL}/rbac/users/${id}/`, { headers })
      if (!userResponse.ok) throw new Error('Failed to fetch user')
      const user = await userResponse.json()
      setUserData(normalizeUserProfile(user))

      // The profile response includes effective modules and active role assignments.
      setUserModules(Array.isArray(user.modules) ? user.modules : [])
      setUserRoles(Array.isArray(user.roles) ? user.roles : [])
      setUserActivity([])
      setActivityError('')
      try {
        const response = await rbacService.getAuditLogs({resource_type: 'UserProfile', resource_id: id, page_size: 20, ordering: '-timestamp'})
        setUserActivity(response.data?.results || (Array.isArray(response.data) ? response.data : []))
      } catch {
        setActivityError('Account activity is unavailable. Please try again later.')
      }

      setLoading(false)
    } catch (err) {
      console.error('Error fetching user details:', err)
      setError(err.message)
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!(await radaiConfirm('Are you sure you want to delete this user? This action cannot be undone.'))) {
      return
    }

    try {
      const token = localStorage.getItem('radai_access_token') || localStorage.getItem('access')
      const response = await fetch(`${API_BASE_URL}/rbac/users/${id}/`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      })

      if (!response.ok) throw new Error('Failed to delete user')

      await radaiAlert('User deleted successfully')
      navigate('/admin/users')
    } catch (err) {
      console.error('Error deleting user:', err)
      await radaiAlert('Failed to delete user')
    }
  }

  const handleToggleStatus = async () => {
    try {
      const token = localStorage.getItem('radai_access_token') || localStorage.getItem('access')
      const response = await fetch(`${API_BASE_URL}/rbac/users/${id}/`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          is_active: !userData.is_active
        })
      })

      if (!response.ok) throw new Error('Failed to update status')

      const updated = await response.json()
      setUserData(normalizeUserProfile(updated))
    } catch (err) {
      console.error('Error updating status:', err)
      await radaiAlert('Failed to update user status')
    }
  }

  const handleResetPassword = async () => {
    if (!(await radaiConfirm(
      "Reset this user's password to the default password? Their current password stops working immediately. No email is sent, so you need to tell them yourself.",
      { confirmLabel: 'Reset password' },
    ))) {
      return
    }

    try {
      const token = localStorage.getItem('radai_access_token') || localStorage.getItem('access')
      const response = await fetch(`${API_BASE_URL}/rbac/users/${id}/reset-password/`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      })

      if (!response.ok) throw new Error('Failed to reset password')

      const { default_password: newPassword } = await response.json().catch(() => ({}))
      await radaiAlert(`Password reset${newPassword ? ` to ${newPassword}` : ' to the default password'}. No email was sent. Tell the user yourself; they must change it at their next login.`)
    } catch (err) {
      console.error('Error resetting password:', err)
      await radaiAlert('The password could not be reset. Please try again.')
    }
  }

  if (loading) {
    return (
      <div className="user-detail-workspace">
        <div className="ud-container">
          <div className="flex items-center justify-center py-20">
            <div className="relative">
              <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200"></div>
              <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-blue-600 absolute top-0"></div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (error || !userData) {
    return (
      <div className="user-detail-workspace">
        <div className="ud-container">
          <div className="bg-white rounded-2xl shadow-lg p-12 text-center">
            <XCircleIcon className="w-20 h-20 text-red-500 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900 mb-2">User Not Found</h2>
            <p className="text-gray-600 mb-6">{error || 'The user you are looking for does not exist.'}</p>
            <button
              onClick={() => navigate('/admin/users')}
              className="px-6 py-3 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors font-medium"
            >
              Back to Users
            </button>
          </div>
        </div>
      </div>
    )
  }

  const tabs = [
    { id: 'overview', name: 'Overview', icon: UserIcon },
    { id: 'modules', name: 'Modules & Permissions', icon: KeyIcon },
    { id: 'roles', name: 'Roles', icon: ShieldCheckIcon },
    { id: 'activity', name: 'Activity Log', icon: ChartBarIcon }
  ]

  return (
    <div className="user-detail-workspace">
      <div className="ud-container">
        {/* Header */}
        <div className="ud-header">
          <button
            onClick={() => navigate('/admin/users')}
            className="ud-back"
          >
            <ArrowLeftIcon className="w-5 h-5" />
            Back to Users
          </button>

          <div className="ud-heading">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">User Details</h1>
              <p className="text-gray-600">Complete profile and activity information</p>
            </div>
            <div className="ud-actions">
              <button
                onClick={() => navigate('/admin/users')}
                className="ud-primary"
              >
                <PencilIcon className="w-5 h-5" />
                Edit
              </button>
              <button
                onClick={handleToggleStatus}
                className={`px-4 py-2 rounded-xl font-medium transition-all ${
                  userData.is_active
                    ? 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                    : 'bg-green-100 text-green-700 hover:bg-green-200'
                }`}
              >
                {userData.is_active ? 'Deactivate' : 'Activate'}
              </button>
              <button
                onClick={handleResetPassword}
                className="px-4 py-2 bg-purple-100 text-purple-700 rounded-xl hover:bg-purple-200 transition-colors flex items-center gap-2"
              >
                <LockClosedIcon className="w-5 h-5" />
                Reset Password
              </button>
              {currentUser?.is_superuser && (
                <button
                  onClick={handleDelete}
                  className="px-4 py-2 bg-red-100 text-red-700 rounded-xl hover:bg-red-200 transition-colors flex items-center gap-2"
                >
                  <TrashIcon className="w-5 h-5" />
                  Delete
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Profile Card */}
        <div className="ud-profile">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-6">
              <div className="ud-avatar">
                {profilePhoto && !photoFailed ? <img key={profilePhoto} src={profilePhoto} alt={`${userData.first_name} ${userData.last_name}`} onError={() => setPhotoFailed(true)} /> : <>{userData.first_name?.[0]}{userData.last_name?.[0]}</>}
              </div>
              <div>
                <h2 className="text-3xl font-bold mb-2">
                  {userData.first_name} {userData.last_name}
                </h2>
                <p className="text-blue-100 text-lg mb-3">{userData.email}</p>
                <div className="flex flex-wrap gap-2">
                  {userData.is_superuser && (
                    <span className="px-3 py-1 bg-yellow-400 text-yellow-900 rounded-full text-sm font-semibold">
                      Super Admin
                    </span>
                  )}
                  {userData.is_staff && (
                    <span className="px-3 py-1 bg-purple-400 text-purple-900 rounded-full text-sm font-semibold">
                      Staff
                    </span>
                  )}
                  {userData.is_active ? (
                    <span className="px-3 py-1 bg-green-400 text-green-900 rounded-full text-sm font-semibold flex items-center gap-1">
                      <CheckCircleIcon className="w-4 h-4" />
                      Active
                    </span>
                  ) : (
                    <span className="px-3 py-1 bg-red-400 text-red-900 rounded-full text-sm font-semibold flex items-center gap-1">
                      <XCircleIcon className="w-4 h-4" />
                      Inactive
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-blue-100 text-sm mb-1">Employee Number</p>
              <p className="text-2xl font-bold">#{userData.employee_number || 'Not assigned'}</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="ud-tabs-panel">
          <div className="ud-tabs">
            <div className="flex" role="tablist" aria-label="User details">
              {tabs.map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    role="tab" aria-selected={activeTab === tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex-1 px-6 py-4 flex items-center justify-center gap-2 font-medium transition-all ${
                      activeTab === tab.id
                        ? 'bg-blue-50 text-blue-600 border-b-2 border-blue-600'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {tab.name}
                 </button>
                )
              })}
            </div>
          </div>

          <div className="ud-tab-content">
            {/* Overview Tab */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Contact Information */}
                  <div className="ud-panel">
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <EnvelopeIcon className="w-5 h-5 text-blue-600" />
                      Contact Information
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Email</p>
                        <p className="text-gray-900 font-medium">{userData.email}</p>
                      </div>
                      {userData.phone && (
                        <div>
                          <p className="text-sm text-gray-500 mb-1">Phone</p>
                          <p className="text-gray-900 font-medium">{userData.phone}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Organization Information */}
                  <div className="ud-panel">
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <BuildingOfficeIcon className="w-5 h-5 text-purple-600" />
                      Organization
                    </h3>
                    <div className="space-y-3">
                      {userData.organization && (
                        <div>
                          <p className="text-sm text-gray-500 mb-1">Organization</p>
                          <p className="text-gray-900 font-medium">{userData.organization_name || userData.organization.name || userData.organization}</p>
                        </div>
                      )}
                      {userData.department && (
                        <div>
                          <p className="text-sm text-gray-500 mb-1">Department</p>
                          <p className="text-gray-900 font-medium">{userData.department}</p>
                        </div>
                      )}
                      {userData.job_title && (
                        <div>
                          <p className="text-sm text-gray-500 mb-1">Job Title</p>
                          <p className="text-gray-900 font-medium">{userData.job_title}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Account Details */}
                  <div className="ud-panel">
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <CalendarIcon className="w-5 h-5 text-green-600" />
                      Account Details
                    </h3>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Canonical Employee UUID</p>
                        <p className="break-all font-mono text-sm text-gray-900">{userData.employee_uuid || 'Not linked'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Login Account ID</p>
                        <p className="font-mono text-sm text-gray-900">{userData.login_account_id || 'Not linked'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Access Profile UUID</p>
                        <p className="break-all font-mono text-sm text-gray-900">{userData.access_profile_uuid}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Created At</p>
                        <p className="text-gray-900 font-medium">
                          {new Date(userData.created_at || userData.date_joined).toLocaleDateString('en-US', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </p>
                      </div>
                      {userData.last_login && (
                        <div>
                          <p className="text-sm text-gray-500 mb-1">Last Login</p>
                          <p className="text-gray-900 font-medium">
                            {new Date(userData.last_login).toLocaleDateString('en-US', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Statistics */}
                  <div className="ud-panel ud-statistics">
                    <h3 className="text-lg font-bold text-gray-900 mb-4 flex items-center gap-2">
                      <ChartBarIcon className="w-5 h-5 text-indigo-600" />
                      Statistics
                    </h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-2xl font-bold text-blue-600">{userModules.length}</p>
                        <p className="text-sm text-gray-600">Modules</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-purple-600">{userRoles.length}</p>
                        <p className="text-sm text-gray-600">Roles</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-green-600">{activityError ? '?' : userActivity.length}</p>
                        <p className="text-sm text-gray-600">Recent account changes</p>
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-orange-600">
                          {userData.is_active ? 'Active' : 'Inactive'}
                        </p>
                        <p className="text-sm text-gray-600">Status</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Modules Tab */}
            {activeTab === 'modules' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                   <span className="px-4 py-2 bg-blue-100 text-blue-700 rounded-xl font-semibold">
                    {userModules.length} Modules
                  </span>
                </div>
                <div className="ud-module-toolbar">
                  <input type="search" aria-label="Search assigned modules" placeholder="Search modules..." value={moduleSearch} onChange={event => { setModuleSearch(event.target.value); setModulePage(1) }} />
                  <span>{matchingModules.length} of {userModules.length} modules</span>
                </div>
                <ul className="ud-module-list" aria-label="Assigned modules">
                  {visibleModules.map((module, index) => <li key={module.id || module.code || index}>
                    <span className="ud-module-symbol"><KeyIcon /></span>
                    <div><strong>{module.name || module.code || module}</strong>{module.description && <p>{module.description}</p>}</div>
                  </li>)}
                </ul>
                {!matchingModules.length && <p className="ud-module-empty">{userModules.length ? 'No modules match your search.' : 'No modules assigned.'}</p>}
                <div className="ud-module-pagination">
                  <span>Showing {matchingModules.length ? (currentModulePage - 1) * 12 + 1 : 0}&ndash;{Math.min(currentModulePage * 12, matchingModules.length)} of {matchingModules.length}</span>
                  <div><button disabled={currentModulePage === 1} onClick={() => setModulePage(currentModulePage - 1)}>Previous</button><span>Page {currentModulePage} of {modulePages}</span><button disabled={currentModulePage === modulePages} onClick={() => setModulePage(currentModulePage + 1)}>Next</button></div>
                </div>
              </div>
            )}

            {/* Roles Tab */}
            {activeTab === 'roles' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-gray-900">Assigned Roles</h3>
                  <span className="px-4 py-2 bg-purple-100 text-purple-700 rounded-xl font-semibold">
                    {userRoles.length} Roles
                  </span>
                </div>
                {userRoles.length > 0 ? (
                  <div className="space-y-4">
                    {userRoles.map((role, index) => (
                      <div
                        key={index}
                        className="ud-role"
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="text-lg font-bold text-gray-900 mb-2">
                              {role.name || role}
                            </h4>
                            {role.description && (
                              <p className="text-gray-600 mb-3">{role.description}</p>
                            )}
                            {role.permissions && role.permissions.length > 0 && (
                              <div className="flex flex-wrap gap-2">
                                {role.permissions.slice(0, 5).map((perm, idx) => (
                                  <span
                                    key={idx}
                                    className="px-3 py-1 bg-white rounded-lg text-sm text-gray-700 border border-purple-200"
                                  >
                                    {perm.name || perm}
                                  </span>
                                ))}
                                {role.permissions.length > 5 && (
                                  <span className="px-3 py-1 bg-white rounded-lg text-sm text-gray-500 border border-gray-200">
                                    +{role.permissions.length - 5} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <ShieldCheckIcon className="w-8 h-8 text-purple-600" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <ShieldCheckIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">No roles assigned</p>
                  </div>
                )}
              </div>
            )}

            {/* Activity Tab */}
            {activeTab === 'activity' && (
              <div>
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-bold text-gray-900">Recent Activity</h3>
                  <span className="px-4 py-2 bg-green-100 text-green-700 rounded-xl font-semibold">
                    {userActivity.length} Activities
                  </span>
                </div>
                {userActivity.length > 0 ? (
                  <div className="space-y-3">
                    {userActivity.map((activity, index) => (
                      <div
                        key={index}
                        className="ud-activity"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <ClockIcon className="w-5 h-5 text-gray-400" />
                            <div>
                              <p className="font-medium text-gray-900">
                                {(activity.action || activity.description || 'User activity').replaceAll('_', ' ')}
                              </p>
                              {activity.details && (
                                <p className="text-sm text-gray-600">{activity.details}</p>
                              )}
                            </div>
                          </div>
                          <span className="text-sm text-gray-500">
                            {new Date(activity.created_at || activity.timestamp).toLocaleString()}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <ChartBarIcon className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-600">{activityError || 'No account activity recorded'}</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default UserDetail

