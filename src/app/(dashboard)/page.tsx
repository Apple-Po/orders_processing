'use client'

import { useState, useEffect } from 'react'
import { apiClient } from '@/lib/api'

export default function DashboardPage() {
  const [backendStatus, setBackendStatus] = useState<string>('checking...')
  const [carriers, setCarriers] = useState<string[]>([])

  useEffect(() => {
    // Test backend connectivity
    const checkBackend = async () => {
      try {
        const health = await apiClient.healthCheck()
        setBackendStatus(`✅ ${health.status} - ${health.service}`)
        
        const carrierData = await apiClient.getCarriers()
        setCarriers(carrierData.carriers)
      } catch (error) {
        setBackendStatus('❌ Backend not available')
        console.error('Backend connection failed:', error)
      }
    }

    checkBackend()
  }, [])

  return (
    <div className="space-y-6">
      <div className="bg-white overflow-hidden shadow rounded-lg">
        <div className="px-4 py-5 sm:p-6">
          <h2 className="text-lg font-medium text-gray-900 mb-4">
            Welcome to Order Processing System
          </h2>
          <p className="text-gray-600 mb-6">
            Manage your orders, shipping, and processing workflows efficiently.
          </p>
          
          {/* Backend Status */}
          <div className="mb-6 p-4 bg-gray-50 rounded-lg">
            <h3 className="font-semibold text-gray-900 mb-2">Backend Status</h3>
            <p className="text-sm text-gray-700">{backendStatus}</p>
            {carriers.length > 0 && (
              <div className="mt-2">
                <p className="text-sm text-gray-600">Available Carriers:</p>
                <p className="text-sm text-blue-600">{carriers.join(', ')}</p>
              </div>
            )}
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-blue-50 p-4 rounded-lg">
              <h3 className="font-semibold text-blue-900">Orders</h3>
              <p className="text-sm text-blue-700">Manage and process orders</p>
            </div>
            
            <div className="bg-green-50 p-4 rounded-lg">
              <h3 className="font-semibold text-green-900">Shipping</h3>
              <p className="text-sm text-green-700">Calculate shipping costs</p>
            </div>
            
            <div className="bg-purple-50 p-4 rounded-lg">
              <h3 className="font-semibold text-purple-900">Settings</h3>
              <p className="text-sm text-purple-700">Configure system settings</p>
            </div>
            
            <div className="bg-orange-50 p-4 rounded-lg">
              <h3 className="font-semibold text-orange-900">Reports</h3>
              <p className="text-sm text-orange-700">View analytics and reports</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
} 