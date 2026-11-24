import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, ActivityIndicator,
  TextInput, TouchableOpacity, RefreshControl, Modal, ScrollView,
} from 'react-native';
import { getMyTickets } from '../../src/api/tickets';
import { errorMessage } from '../../src/api/client';
import { useFocusEffect } from 'expo-router';

export default function MyTicketsScreen() {
  const [tickets, setTickets] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null);

  const load = useCallback(async (pg = 1, q = '', isRefresh = false) => {
    if (pg === 1) isRefresh ? setRefreshing(true) : setLoading(true);
    else setLoadingMore(true);
    setError('');
    try {
      const res = await getMyTickets(pg, q);
      const newData = res.data.data || [];
      setTickets(pg === 1 ? newData : prev => [...prev, ...newData]);
      setMeta(res.data);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  // Reload when tab is focused
  useFocusEffect(useCallback(() => { setPage(1); load(1, search); }, []));

  function doSearch(q) {
    setSearch(q);
    setPage(1);
    load(1, q);
  }

  function loadNextPage() {
    if (loadingMore || !meta || page >= meta.last_page) return;
    const next = page + 1;
    setPage(next);
    load(next, search);
  }

  const statusColor = (s) => {
    if (s === 'paid') return '#059669';
    if (s === 'void') return '#6B7280';
    return '#D97706';
  };

  return (
    <View style={styles.root}>
      <View style={styles.searchBar}>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={doSearch}
          placeholder="Search ticket, driver, violation…"
          placeholderTextColor="#9CA3AF"
          clearButtonMode="while-editing"
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#1B4FD8" style={{ marginTop: 40 }} />
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity onPress={() => load(1, search)} style={styles.retryBtn}>
            <Text style={styles.retryText}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={t => String(t.id)}
          contentContainerStyle={tickets.length === 0 ? styles.center : { padding: 12 }}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => { setPage(1); load(1, search, true); }}
              tintColor="#1B4FD8"
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyIcon}>▤</Text>
              <Text style={styles.emptyTitle}>No tickets found</Text>
              <Text style={styles.emptySub}>Tickets you issue appear here.</Text>
            </View>
          }
          ListFooterComponent={loadingMore ? <ActivityIndicator color="#1B4FD8" style={{ padding: 16 }} /> : null}
          onEndReached={loadNextPage}
          onEndReachedThreshold={0.3}
          renderItem={({ item: t }) => (
            <TouchableOpacity style={styles.row} onPress={() => setSelected(t)}>
              <View style={styles.rowLeft}>
                <Text style={styles.ticketNo}>{t.ticket_number}</Text>
                <Text style={styles.violation}>{t.violation}</Text>
                <Text style={styles.meta}>
                  {t.driver ? `${t.driver.first_name} ${t.driver.last_name}` : '—'} · {t.location}
                </Text>
                <Text style={styles.date}>{new Date(t.issued_at).toLocaleString('en-PH')}</Text>
              </View>
              <View style={styles.rowRight}>
                <View style={[styles.badge, { backgroundColor: statusColor(t.status) + '22' }]}>
                  <Text style={[styles.badgeText, { color: statusColor(t.status) }]}>{t.status}</Text>
                </View>
                <Text style={styles.fine}>₱{Number(t.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}</Text>
              </View>
            </TouchableOpacity>
          )}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        />
      )}

      {/* Ticket Detail Modal */}
      <Modal visible={!!selected} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.detailModal}>
          <View style={styles.detailHeader}>
            <Text style={styles.detailTitle}>{selected?.ticket_number}</Text>
            <TouchableOpacity onPress={() => setSelected(null)}>
              <Text style={styles.detailClose}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.detailContent}>
            {selected && (
              <>
                <View style={[styles.badge, { backgroundColor: statusColor(selected.status) + '22', alignSelf: 'flex-start', marginBottom: 16 }]}>
                  <Text style={[styles.badgeText, { color: statusColor(selected.status) }]}>{selected.status}</Text>
                </View>
                {[
                  ['Driver', selected.driver ? `${selected.driver.first_name} ${selected.driver.last_name}` : '—'],
                  ['License', selected.driver?.license_number || '—'],
                  ['Violation', selected.violation],
                  ['Location', selected.location],
                  ['Fine', `₱${Number(selected.fine_amount).toLocaleString('en-PH', { minimumFractionDigits: 2 })}`],
                  ['Issued', new Date(selected.issued_at).toLocaleString('en-PH')],
                  ['Remarks', selected.remarks || 'None'],
                  ['SMS notice', selected.notification?.status || 'No notice queued'],
                ].map(([label, value]) => (
                  <View key={label} style={styles.detailRow}>
                    <Text style={styles.detailLabel}>{label}</Text>
                    <Text style={styles.detailValue}>{value}</Text>
                  </View>
                ))}
              </>
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F2F2F7' },
  searchBar: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(15,23,42,0.07)',
  },
  searchInput: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14.5,
    color: '#0F172A',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  errorText: { color: '#991B1B', textAlign: 'center', marginBottom: 12 },
  retryBtn: { backgroundColor: '#2563EB', borderRadius: 10, paddingHorizontal: 20, paddingVertical: 10 },
  retryText: { color: '#fff', fontWeight: '600' },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: '#334155' },
  emptySub: { fontSize: 13, color: '#64748B', marginTop: 4 },
  row: {
    maxWidth: 960,
    width: '100%',
    alignSelf: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 1,
  },
  rowLeft: { flex: 1, marginRight: 10 },
  ticketNo: { fontSize: 13, fontWeight: '700', color: '#1B4FD8', fontFamily: 'monospace' },
  violation: { fontSize: 14, fontWeight: '600', color: '#111827', marginTop: 2 },
  meta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  date: { fontSize: 11, color: '#9CA3AF', marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginBottom: 4 },
  badgeText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  fine: { fontSize: 13, fontWeight: '700', color: '#111827' },
  // Detail modal
  detailModal: { flex: 1, backgroundColor: '#fff' },
  detailHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1, borderBottomColor: '#F3F4F6',
  },
  detailTitle: { fontSize: 17, fontWeight: '700', color: '#1B4FD8', fontFamily: 'monospace' },
  detailClose: { fontSize: 20, color: '#6B7280' },
  detailContent: { padding: 20 },
  detailRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
  detailLabel: { fontSize: 12, fontWeight: '600', color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 },
  detailValue: { fontSize: 15, color: '#111827' },
});
