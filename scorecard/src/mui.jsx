// RTL as in the Material UI guide: dir on the page, direction in the theme, and the stylis plugin.
import { useState } from 'react';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import rtlPlugin from '@mui/stylis-plugin-rtl';
import { prefixer } from 'stylis';
import { Button, Menu, MenuItem, Slider, Tab, Tabs, ThemeProvider, ToggleButton, ToggleButtonGroup, createTheme } from '@mui/material';
import { SimpleTreeView, TreeItem } from '@mui/x-tree-view';
import { libraryDir as dir, names, show } from './shared.js';

const cache = createCache(dir === 'rtl' ? { key: 'muirtl', stylisPlugins: [prefixer, rtlPlugin] } : { key: 'mui' });
function App() {
  const [tab, setTab] = useState(0);
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} aria-label="Tabs">{names.map((n) => <Tab key={n} label={n} />)}</Tabs>
      <div style={{ width: 300, margin: 30 }}><Slider defaultValue={50} aria-label="Volume" /></div>
      <Button aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)}>Menu</Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>{names.map((n) => <MenuItem key={n}>{n}</MenuItem>)}</Menu>
      <SimpleTreeView aria-label="Files"><TreeItem itemId="a" label="src"><TreeItem itemId="b" label="index.js" /></TreeItem><TreeItem itemId="c" label="README" /></SimpleTreeView>
    </>
  );
}
show(<CacheProvider value={cache}><ThemeProvider theme={createTheme(dir ? { direction: dir } : {})}><App /></ThemeProvider></CacheProvider>);
