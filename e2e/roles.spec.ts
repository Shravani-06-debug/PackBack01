import {test,expect} from '@playwright/test'
test('demo roles',async({page})=>{
await page.goto('/')
for(const role of ['Resident','Attendant','Driver','Sorter','Buyer','Admin']){
if(!await page.getByRole('button',{name:role,exact:true}).isVisible())await page.locator('summary').first().click()
await page.getByRole('button',{name:role,exact:true}).click()
await expect(page.getByRole('heading',{level:1})).toHaveText(role)
expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
}
})
test('demo OTP and logout',async({page})=>{
await page.goto('/')
await page.getByLabel('Demo OTP').fill('123456')
await page.getByRole('button',{name:'Sign in'}).click()
await expect(page.locator('h1')).toHaveText('Resident')
await page.getByRole('button',{name:'Sign out'}).click()
await expect(page.locator('h1')).toContainText('Reuse first')
})
