// RTL as in the Ant Design guide: ConfigProvider direction.
import { Button, Calendar, ConfigProvider, Dropdown, Slider, Tabs, Tree } from 'antd';
import { libraryDir as dir, names, show } from './shared.js';

const items = [{ key: 'a', label: 'New' }, { key: 'b', label: 'Share', children: [{ key: 'c', label: 'Email' }, { key: 'd', label: 'Copy link' }] }, { key: 'e', label: 'Close' }];
show(
  <ConfigProvider direction={dir}>
    <Tabs items={names.map((n) => ({ key: n, label: n, children: n }))} />
    <div style={{ width: 300, margin: 30 }}><Slider defaultValue={50} ariaLabelForHandle="Volume" /></div>
    <Dropdown menu={{ items }} trigger={['click']} autoFocus><Button aria-haspopup="menu">Menu</Button></Dropdown>
    <Tree aria-label="Files" treeData={[{ key: 'a', title: 'src', children: [{ key: 'b', title: 'index.js' }] }, { key: 'c', title: 'README' }]} />
  </ConfigProvider>,
);
