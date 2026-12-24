import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { fetchCurrentUser } from '../../store/slices/rbacSlice'

/** Only decides whether to show Delete; the server checks the same permission again. */
export default function useCanDeleteEnquiries() {
  const dispatch = useDispatch()
  const profile = useSelector(state => state.rbac?.currentUser)
  useEffect(() => { if (!profile) dispatch(fetchCurrentUser()) }, [dispatch, profile])
  return profile?.module_actions?.enquiry_management?.includes('delete') === true
}
