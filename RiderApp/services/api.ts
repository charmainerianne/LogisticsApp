const BASE_URL = 'http://192.168.1.12:8000/api';

export const fetchPendingOrders = async () => {
    try {
        const response = await fetch(`${BASE_URL}/orders/pending/`, {
            headers: {
                'Accept': 'application/json',
                'Bypass-Tunnel-Reminder': 'true'
            }
        });

        const contentType = response.headers.get('content-type');

        // If server returned HTML 
        if (contentType && contentType.includes('text/html')) {
            const htmlText = await response.text();
            console.error('Server returned HTML instead of JSON:', htmlText.slice(0, 300));
            return [];
        }

        return await response.json();
    } catch (error) {
        console.error('Error fetching pending orders: ', error);
        return[];
    }
};

export const acceptOrderApi = async (orderId: string) => {
    try {
        const response = await fetch(`${BASE_URL}/orders/accept/${orderId}/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
        });

        if (!response.ok) {
            console.error(`Accept Order failed with status: ${response.status}`);
            return null;
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching accepting order:', error);
    }
};

export const updateRiderLocationApi = async (riderId: number, latitude: number, longitude: number) => {
    try {
        const response = await fetch(`${BASE_URL}/rider/location/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ rider_id: riderId, latitude, longitude }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating location:', error);
    }
};

export const updateOrderStatusApi = async (orderId: string | number, status: 'ACCEPTED' | 'IN_TRANSIT' | 'DELIVERED' | 'CANCELLED') => {
    try {
        const response = await fetch(`${BASE_URL}/orders/${orderId}/status/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
        });
        return await response.json();
    } catch (error) {
        console.error('Error updating order status:', error);
    }
};