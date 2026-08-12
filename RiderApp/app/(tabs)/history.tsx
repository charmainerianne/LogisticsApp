import React, { useState, useEffect } from 'react';
import { StyleSheet, Text, View, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchPendingOrders } from '../../services/api';

interface OrderItem {
  id: number | string;
  buyerId: string;
  address: string;
  status: string;
}

export default function HistoryScreen() {
  const [completeOrders, setCompleteOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const loadHistory = async () => {
    const allOrders = await fetchPendingOrders();
    if (Array.isArray(allOrders)) {
      setCompleteOrders(allOrders.filter((o: any) => o.status === 'DELIVERED'));
    }
    setLoading(false);
    setRefreshing(false);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Delivery History</Text>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#BC5454" style={{ marginTop: 40}}/>
      ) : (
        <FlatList
          data= {completeOrders}
          keyExtractor={(item: any) => item.id.toString()}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadHistory} />}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Ionicons name="time-outline" size={50} color="#BDC3C7"/>
              <Text style={styles.emptyText}>No completed deliveries yet.</Text>
            </View>
          }
          renderItem={({ item }: any) => (
            <View style={styles.card}>
              <Text style={styles.buyer}>{item.buyerId}</Text>
              <Text style={styles.address}>{item.address}</Text>
              <Text style={styles.badge}>COMPLETED</Text>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF' },
  text: { fontSize: 18, fontWeight: 'bold', color: '#BC5454' },
  header: { backgroundColor: '#BC5454', paddingTop: 50, paddingBottom: 16, paddingHorizontal: 20 },
  headerTitle: {fontSize: 20, fontWeight: 'bold', color: '#FFF'},
  emptyBox: { alignItems: 'center', marginTop: 80 },
  emptyText: { color: '#7F8C8D', marginTop: 10 },
  card: { backgroundColor: '#FFF', marginHorizontal: 16, marginTop: 12, padding: 16, borderRadius: 10, elevation: 2 },
  buyer: { fontSize: 16, fontWeight: 'bold', color: '#2C3E50' },
  address: { fontSize: 13, color: '#7F8C8D', marginTop: 4 },
  badge: { color: '#2ECC71', fontWeight: 'bold', marginTop: 8, fontSize: 12 }
});