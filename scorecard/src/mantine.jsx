// RTL as in the Mantine guide: dir on the page and DirectionProvider.
import { Button, DirectionProvider, MantineProvider, Menu, Slider, Tabs, Tree } from '@mantine/core';
import { Calendar } from '@mantine/dates';
import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import { dir, names, show, told } from './shared.js';

const app = (
  <MantineProvider>
    <Tabs defaultValue="One"><Tabs.List aria-label="Tabs">{names.map((n) => <Tabs.Tab key={n} value={n}>{n}</Tabs.Tab>)}</Tabs.List></Tabs>
    <div style={{ width: 300, margin: 30 }}><Slider defaultValue={50} thumbLabel="Volume" /></div>
    <Menu><Menu.Target><Button>Menu</Button></Menu.Target><Menu.Dropdown><Menu.Item>New</Menu.Item><Menu.Sub><Menu.Sub.Target><Menu.Sub.Item>Share</Menu.Sub.Item></Menu.Sub.Target><Menu.Sub.Dropdown><Menu.Item>Email</Menu.Item><Menu.Item>Copy link</Menu.Item></Menu.Sub.Dropdown></Menu.Sub><Menu.Item>Close</Menu.Item></Menu.Dropdown></Menu>
    <Tree aria-label="Files" data={[{ value: 'a', label: 'src', children: [{ value: 'b', label: 'index.js' }] }, { value: 'c', label: 'README' }]} />
  </MantineProvider>
);
show(told ? <DirectionProvider initialDirection={dir}>{app}</DirectionProvider> : app);
