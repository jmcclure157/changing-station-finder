import { beforeEach, describe, expect, it } from 'vitest'
import { cleanName, cleanZip, loadProfile, saveProfile } from './profile'

describe('profile', () => {
  beforeEach(() => localStorage.clear())

  it('is null until the welcome screen is done', () => {
    expect(loadProfile()).toBeNull()
    saveProfile({ childName: 'Rocky', zip: '75205', zipCenter: { lat: 32.8, lng: -96.8 } })
    expect(loadProfile()).toEqual({ childName: 'Rocky', zip: '75205', zipCenter: { lat: 32.8, lng: -96.8 } })
  })

  it('carries over a name from the old headline editor', () => {
    localStorage.setItem('csf.kidName.v1', 'Rocky')
    expect(loadProfile()).toEqual({ childName: 'Rocky', zip: '' })
  })

  it('cleans names and zips', () => {
    expect(cleanName('  Rocky   Balboa ')).toBe('Rocky Balboa')
    expect(cleanName('x'.repeat(40))).toHaveLength(24)
    expect(cleanZip(' 75205 ')).toBe('75205')
    expect(cleanZip('75205-1234')).toBe('75205')
    expect(cleanZip('7520')).toBe('')
    expect(cleanZip('abcde')).toBe('')
  })
})
