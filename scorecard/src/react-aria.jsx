// RTL as in the React Aria guide: the locale sets the direction.
import { Button, Calendar, CalendarCell, CalendarGrid, Heading, I18nProvider, Menu, MenuItem, MenuTrigger, Popover, Radio, RadioGroup, Slider, SliderThumb, SliderTrack, SubmenuTrigger, Tab, TabList, TabPanel, Tabs, Toolbar, Tree, TreeItem, TreeItemContent } from 'react-aria-components';
import { dir, names, show, told } from './shared.js';

const app = (
  <>
    <Tabs><TabList aria-label="Tabs" style={{ display: 'flex' }}>{names.map((n) => <Tab key={n} id={n}>{n}</Tab>)}</TabList>{names.map((n) => <TabPanel key={n} id={n}>{n}</TabPanel>)}</Tabs>
    <Slider defaultValue={50} aria-label="Volume" style={{ width: 300, margin: 30 }}><SliderTrack style={{ height: 30, width: '100%' }}><SliderThumb style={{ width: 20, height: 20, top: '50%', background: '#134e8a' }} /></SliderTrack></Slider>
    <MenuTrigger><Button>Menu</Button><Popover><Menu><MenuItem>New</MenuItem><SubmenuTrigger><MenuItem>Share</MenuItem><Popover><Menu><MenuItem>Email</MenuItem><MenuItem>Copy link</MenuItem></Menu></Popover></SubmenuTrigger><MenuItem>Close</MenuItem></Menu></Popover></MenuTrigger>
    <Toolbar aria-label="Format" style={{ display: 'flex' }}>{names.map((n) => <Button key={n}>{n}</Button>)}</Toolbar>
    <Calendar aria-label="Date"><header><Button slot="previous" aria-label="Previous">-</Button><Heading /><Button slot="next" aria-label="Next">+</Button></header><CalendarGrid>{(date) => <CalendarCell date={date} />}</CalendarGrid></Calendar>
  </>
);
show(told ? <I18nProvider locale={dir === 'rtl' ? 'ar-EG' : 'en-US'}>{app}</I18nProvider> : app);
