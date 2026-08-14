const BASE_URL = 'http://192.168.1.11:8000/api';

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

export const acceptOrderApi = async (orderId: string | number) => {
    try {
        const response = await fetch(`${BASE_URL}/orders/accept/${orderId}/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        });

        if (!response.ok) {
            console.error(`Accept Order failed with status: ${response.status}`);
            return false;
        }
        
        return await response.json();
    } catch (error) {
        console.error('Error fetching accepting order:', error);
        return false;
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

export const updateOrderStatusApi = async (orderId: string | number, nextStatus: string ) => {
    try {
        const response = await fetch(`${BASE_URL}/orders/${orderId}/status/`, {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Accept': 'application/json',
            },
            body: JSON.stringify({ status: nextStatus }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => null);
            console.error(`Status update failed [${response.status}]:`, errorData);
            return false;
        }

        return await response.json();
    } catch (error) {
        console.error('Error updating order status:', error);
        return false;
    }
};

export const fetchActiveDeliveryApi = async () => {
    try {
        const response = await fetch(`${BASE_URL}/orders/active`, {
            method: 'GET',
            headers: {
                'Content-Type': 'application/json',
                'Accept': 'application/json,'
            },
        });

        if (!response.ok) {
            return null;
        }
        return await response.json();
    } catch (error) {
        console.error('Error fetching active delivery:', error);
        return null;
    }
};