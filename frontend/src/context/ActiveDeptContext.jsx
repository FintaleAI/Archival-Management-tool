import { createContext, useContext, useState } from 'react'

/**
 * Stores the department the archival user is currently working in
 * (may differ from user.department_id when cross-dept is allowed).
 * { id: number, name: string } | null
 */
const ActiveDeptContext = createContext(null)

export function ActiveDeptProvider({ children }) {
  const [activeDept, setActiveDept] = useState(null)
  return (
    <ActiveDeptContext.Provider value={{ activeDept, setActiveDept }}>
      {children}
    </ActiveDeptContext.Provider>
  )
}

export const useActiveDept = () => useContext(ActiveDeptContext)
