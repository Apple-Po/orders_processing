import { useState, useEffect } from 'react';

interface ExchangeRateHook {
  exchangeRate: number;
  loading: boolean;
  error: string | null;
  convertRmbToUsd: (rmbAmount: number) => number;
  refreshExchangeRate: () => Promise<void>;
}

const DEFAULT_EXCHANGE_RATE = 0.139271;

export const useExchangeRate = (): ExchangeRateHook => {
  const [exchangeRate, setExchangeRate] = useState<number>(DEFAULT_EXCHANGE_RATE);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchExchangeRate = async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch configurable rules
      const response = await fetch('/api/configurable-rules');
      if (!response.ok) {
        throw new Error('Failed to fetch exchange rate');
      }

      const rules = await response.json();
      
      // Find the exchange rate rule
      const exchangeRateRule = rules.find((rule: any) => 
        rule.id === 'rmb_to_usd_exchange_rate' && rule.active
      );

      if (exchangeRateRule && exchangeRateRule.value) {
        setExchangeRate(exchangeRateRule.value);
      } else {
        // Fallback to default if not found
        setExchangeRate(DEFAULT_EXCHANGE_RATE);
      }
    } catch (err) {
      console.error('Error fetching exchange rate:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setExchangeRate(DEFAULT_EXCHANGE_RATE); // Fallback to default
    } finally {
      setLoading(false);
    }
  };

  const convertRmbToUsd = (rmbAmount: number): number => {
    return rmbAmount * exchangeRate;
  };

  const refreshExchangeRate = async () => {
    await fetchExchangeRate();
  };

  useEffect(() => {
    fetchExchangeRate();
  }, []);

  return {
    exchangeRate,
    loading,
    error,
    convertRmbToUsd,
    refreshExchangeRate
  };
};
