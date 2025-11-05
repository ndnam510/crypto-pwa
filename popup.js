document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('ticker-input');
  const button = document.getElementById('check-btn');
  const resultEl = document.getElementById('result');
  const addWatchBtn = document.getElementById('add-watch-btn');
  const watchlistContainer = document.getElementById('watchlist-list');
  const reloadWatchlistBtn = document.getElementById('reload-watchlist');
  const popularTopContainer = document.getElementById('popular-top');

  function setResult(text) {
    if (resultEl) resultEl.textContent = text;
  }

  // Helper: fetch với retry + backoff
async function retryFetch(url, options = {}, retries = 3, delay = 1000) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, options);

      if (res.ok) {
        return res;
      }

      // Nếu bị rate limit (429) hoặc lỗi server (5xx) thì thử lại
      if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
        if (attempt < retries) {
          // Exponential backoff + jitter
          const backoff = delay * Math.pow(2, attempt) + Math.random() * 300;
          await new Promise(r => setTimeout(r, backoff));
          continue;
        }
      }

      // Nếu không phải lỗi retry-able → throw luôn
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    } catch (err) {
      if (attempt < retries) {
        const backoff = delay * Math.pow(2, attempt) + Math.random() * 300;
        await new Promise(r => setTimeout(r, backoff));
      } else {
        throw err;
      }
    }
  }
}

const quickMap = {
  BTC: { id: 'bitcoin', name: 'Bitcoin' },
  ETH: { id: 'ethereum', name: 'Ethereum' },
  WLD: { id: 'worldcoin', name: 'Worldcoin' },
  USDT: { id: 'tether', name: 'Tether' },
  USDC: { id: 'usd-coin', name: 'USD Coin' },
  BNB: { id: 'binancecoin', name: 'BNB' },
  SOL: { id: 'solana', name: 'Solana' },
  ARB: { id: 'arbitrum', name: 'Arbitrum' },
  OP: { id: 'optimism', name: 'Optimism' },
  TON: { id: 'the-open-network', name: 'Toncoin' },
};

const cache = {};

async function fetchPriceFromCoingecko(symbolInput) {
  
  const symbol = (symbolInput || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  
  if (!symbol) {
    throw new Error('Please enter a symbol.');
  }
  if (symbol.length < 2 || symbol.length > 8) {
    throw new Error(`Invalid symbol: "${symbolInput}"`);
  }

  // Check cache trước
  if (cache[symbol]) {
    return cache[symbol];
  }

  let coinId, coinName;

  if (quickMap[symbol]) {
    ({ id: coinId, name: coinName } = quickMap[symbol]);
  } else {
    try {
      // Search coinId qua API
      const searchUrl = `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(symbol)}`;
      
      const res = await retryFetch(searchUrl);
      
      const data = await res.json();
      
      const exact = (data.coins || []).find(c => (c.symbol || '').toUpperCase() === symbol);
      const best = exact || data.coins?.[0];
      coinId = best?.id;
      coinName = best?.name;
      
    } catch (error) {
      throw error;
    }
  }

  if (!coinId) {
    return { priceUSD: null, coinId: null, coinName: null, symbol };
  }

  try {
    // Lấy giá (có retry/backoff)
    const priceUrl = `https://api.coingecko.com/api/v3/simple/price?ids=${coinId}&vs_currencies=usd`;
    
    const priceRes = await retryFetch(priceUrl);
    
    const priceData = await priceRes.json();
    
    const priceUSD = priceData?.[coinId]?.usd ?? null;

    const result = { priceUSD, coinId, coinName, symbol };
    cache[symbol] = result; // cache lại
    return result;
  } catch (error) {
    throw error;
  }
}


  async function handleCheck() {
    
    const raw = (input?.value || '').trim();
    
    if (!raw) {
      setResult('Input crypto ticker.');
      return;
    }

    setResult('Loading...');

    try {
      const { priceUSD, coinName, coinId, symbol } = await fetchPriceFromCoingecko(raw);
      
      
      if (priceUSD == null) {
        setResult(`No price found for "${symbol || raw}"`);
        if (addWatchBtn) addWatchBtn.style.display = 'none';
        return;
      }
      
      const text = `${coinName || coinId} (${symbol}): $${Number(priceUSD).toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
      setResult(text);
      
      // show add-to-watchlist when we have a valid result
      if (addWatchBtn) {
        addWatchBtn.style.display = 'inline-block';
        addWatchBtn.dataset.symbol = symbol;
        addWatchBtn.dataset.coinId = coinId || '';
        addWatchBtn.dataset.coinName = coinName || '';
        addWatchBtn.dataset.price = String(priceUSD);
      }
    } catch (e) {
      setResult(`Error: ${e.message || e}`);
    }
  }

  button?.addEventListener('click', handleCheck);
  input?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleCheck();
    }
  });

  const footer = document.querySelector('.footer');
  if (footer) {
    footer.style.cursor = 'pointer';
    footer.addEventListener('click', () => {
      window.open('https://www.coingecko.com/vi', '_blank');
    });
  }

  function getStoredWatchlist() {
    try {
      const raw = localStorage.getItem('watchlist');
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function setStoredWatchlist(list) {
    try {
      localStorage.setItem('watchlist', JSON.stringify(list));
    } catch (e) {}
  }

  function renderWatchlist(list) {
    if (!watchlistContainer) return;
    if (!list.length) {
      watchlistContainer.innerHTML = '<div style="opacity:0.8">No items yet.</div>';
      return;
    }
    watchlistContainer.innerHTML = '';
    list.forEach(item => {
      const row = document.createElement('div');
      row.style.display = 'flex';
      row.style.alignItems = 'center';
      row.style.justifyContent = 'space-between';
      row.style.gap = '8px';
      row.style.marginBottom = '6px';

      const left = document.createElement('div');
      left.textContent = `${item.coinName || item.coinId} (${item.symbol})`;

      const right = document.createElement('div');
      right.style.display = 'flex';
      right.style.alignItems = 'center';
      right.style.gap = '8px';

      const price = document.createElement('span');
      price.textContent = item.priceUSD != null ? `$${Number(item.priceUSD).toLocaleString(undefined, { maximumFractionDigits: 8 })}` : '—';
      right.appendChild(price);

      const removeBtn = document.createElement('button');
      removeBtn.textContent = '✕';
      removeBtn.title = 'Remove';
      removeBtn.style.background = 'rgba(255,255,255,0.2)';
      removeBtn.style.border = 'none';
      removeBtn.style.color = '#fff';
      removeBtn.style.borderRadius = '6px';
      removeBtn.style.padding = '4px 8px';
      removeBtn.style.cursor = 'pointer';
      removeBtn.addEventListener('click', () => {
        const updated = getStoredWatchlist().filter(x => x.symbol !== item.symbol);
        setStoredWatchlist(updated);
        renderWatchlist(updated);
      });
      right.appendChild(removeBtn);

      row.appendChild(left);
      row.appendChild(right);
      watchlistContainer.appendChild(row);
    });
  }

  async function refreshWatchlistPrices() {
    console.log('refreshWatchlistPrices: Starting refresh...');
    const list = getStoredWatchlist();
    console.log('refreshWatchlistPrices: Current watchlist:', list);
    
    if (!list.length) {
      renderWatchlist(list);
      return;
    }
    
    // Clear old prices immediately and show loading state
    const listWithClearedPrices = list.map(item => ({ ...item, priceUSD: null }));
    console.log('refreshWatchlistPrices: Clearing prices, showing loading state');
    setStoredWatchlist(listWithClearedPrices);
    renderWatchlist(listWithClearedPrices);
    
    // Re-fetch each coin's price and update UI as soon as each price is retrieved
    const updated = [...list];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      console.log(`refreshWatchlistPrices: Fetching price for ${item.symbol}...`);
      try {
        const { priceUSD, coinName } = await fetchPriceFromCoingecko(item.symbol);
        console.log(`refreshWatchlistPrices: Got price for ${item.symbol}:`, priceUSD);
        updated[i] = { ...item, priceUSD, coinName: coinName || item.coinName };
        
        // Update storage and UI immediately for this coin
        setStoredWatchlist(updated);
        renderWatchlist(updated);
        console.log(`refreshWatchlistPrices: Updated UI for ${item.symbol}`);
      } catch (e) {
        console.error(`refreshWatchlistPrices: Error fetching price for ${item.symbol}:`, e);
        // Keep original item if fetch fails
        updated[i] = item;
      }
    }
    console.log('refreshWatchlistPrices: Refresh completed');
  }

  addWatchBtn?.addEventListener('click', () => {
    const symbol = addWatchBtn?.dataset?.symbol;
    if (!symbol) return;
    const coinId = addWatchBtn.dataset.coinId || '';
    const coinName = addWatchBtn.dataset.coinName || '';
    const price = addWatchBtn.dataset.price ? Number(addWatchBtn.dataset.price) : null;
    const current = getStoredWatchlist();
    const exists = current.some(x => (x.symbol || '').toUpperCase() === symbol.toUpperCase());
    if (!exists) {
      current.push({ symbol, coinId, coinName, priceUSD: price });
      setStoredWatchlist(current);
      renderWatchlist(current);
    }
  });

  reloadWatchlistBtn?.addEventListener('click', () => {
    reloadWatchlistBtn.disabled = true;
    
    // Add rotating animation to the refresh icon
    const refreshIcon = reloadWatchlistBtn.querySelector('svg');
    if (refreshIcon) {
      refreshIcon.classList.add('refresh-rotating');
      console.log('Added rotation class to refresh icon');
    } else {
      console.log('Refresh icon not found');
    }
    
    refreshWatchlistPrices().finally(() => {
      reloadWatchlistBtn.disabled = false;
      
      // Remove rotating animation from the refresh icon
      const refreshIcon = reloadWatchlistBtn.querySelector('svg');
      if (refreshIcon) {
        refreshIcon.classList.remove('refresh-rotating');
        console.log('Removed rotation class from refresh icon');
      } else {
        console.log('Refresh icon not found when removing rotation');
      }
    });
  });

  // Handle popular ticker button clicks
  document.querySelectorAll('.ticker-btn').forEach(btn => {
    btn.addEventListener('click', async () => {
      const symbol = btn.dataset.symbol;
      if (!symbol) return;
      
      // Update input field with the clicked symbol
      if (input) {
        input.value = symbol;
      }
      
      // Show loading state
      setResult('Loading...');
      
      try {
        const { priceUSD, coinName, coinId } = await fetchPriceFromCoingecko(symbol);
        
        if (priceUSD == null) {
          setResult(`No price found for "${symbol}"`);
          if (addWatchBtn) addWatchBtn.style.display = 'none';
          return;
        }
        
        const text = `${coinName || coinId} (${symbol}): $${Number(priceUSD).toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
        setResult(text);
        
        // Show add-to-watchlist button
        if (addWatchBtn) {
          addWatchBtn.style.display = 'inline-block';
          addWatchBtn.dataset.symbol = symbol;
          addWatchBtn.dataset.coinId = coinId || '';
          addWatchBtn.dataset.coinName = coinName || '';
          addWatchBtn.dataset.price = String(priceUSD);
        }
      } catch (e) {
        setResult(`Error: ${e.message || e}`);
        if (addWatchBtn) addWatchBtn.style.display = 'none';
      }
    });
  });

  // initial render
  renderWatchlist(getStoredWatchlist());
  
  // auto refresh watchlist prices on app open and when returning to app
  try {
    refreshWatchlistPrices();
  } catch (e) {}
  
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      try { refreshWatchlistPrices(); } catch (e) {}
      try { renderPopularSections(); } catch (e) {}
    }
  });

  // ----- Popular sections with prices -----
  const POPULAR = ['BTC', 'ETH', 'SOL'];

  function createPopularRow(symbol, priceText) {
    const row = document.createElement('button');
    row.className = 'ticker-btn';
    row.dataset.symbol = symbol;
    row.style.display = 'flex';
    row.style.justifyContent = 'space-between';
    row.style.alignItems = 'center';
    row.style.width = '100%';
    row.style.padding = '10px 12px';
    row.style.fontSize = '18px';
    row.style.borderRadius = '10px';
    row.style.background = 'rgba(255,255,255,0.14)';
    row.style.boxShadow = '0 0 8px rgba(255,255,255,0.08)';

    const left = document.createElement('span');
    left.textContent = symbol;
    left.style.fontWeight = '700';

    const right = document.createElement('span');
    right.textContent = priceText || '—';
    right.style.opacity = '0.95';

    row.appendChild(left);
    row.appendChild(right);

    // click triggers price check like quick buttons
    row.addEventListener('click', async () => {
      if (input) input.value = symbol;
      setResult('Loading...');
      try {
        const { priceUSD, coinName, coinId } = await fetchPriceFromCoingecko(symbol);
        if (priceUSD == null) {
          setResult(`No price found for "${symbol}"`);
          if (addWatchBtn) addWatchBtn.style.display = 'none';
          return;
        }
        const text = `${coinName || coinId} (${symbol}): $${Number(priceUSD).toLocaleString(undefined, { maximumFractionDigits: 8 })}`;
        setResult(text);
        if (addWatchBtn) {
          addWatchBtn.style.display = 'inline-block';
          addWatchBtn.dataset.symbol = symbol;
          addWatchBtn.dataset.coinId = coinId || '';
          addWatchBtn.dataset.coinName = coinName || '';
          addWatchBtn.dataset.price = String(priceUSD);
        }
      } catch (e) {
        setResult(`Error: ${e.message || e}`);
        if (addWatchBtn) addWatchBtn.style.display = 'none';
      }
    });
    return row;
  }

  async function renderPopular(container) {
    if (!container) return;
    container.innerHTML = '';
    const results = await Promise.all(
      POPULAR.map(async (sym) => {
        try {
          const { priceUSD } = await fetchPriceFromCoingecko(sym);
          return { sym, priceUSD };
        } catch (_) {
          return { sym, priceUSD: null };
        }
      })
    );
    results.forEach(({ sym, priceUSD }) => {
      const priceText = priceUSD != null ? `$${Number(priceUSD).toLocaleString(undefined, { maximumFractionDigits: 8 })}` : '—';
      container.appendChild(createPopularRow(sym, priceText));
    });
  }

  async function renderPopularSections() {
    await Promise.all([
      renderPopular(popularTopContainer),
    ]);
  }

  // initial popular render
  renderPopularSections();
}); 